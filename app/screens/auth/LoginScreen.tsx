import React, { useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { View, Text, StyleSheet, Platform, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { secureLog, secureError } from '../../utils/logger';
import { SimpleButton as Button } from '../../components/UI/SimpleButton';
import { Input } from '../../components/UI/Input';
import { theme } from '../../theme/theme';
import { useRoute, RouteProp } from '@react-navigation/native';
import { Phone, Shield, Home, Wrench } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { db, doc, setDoc, getDoc, sendPhoneOtp } from '../../services/firebase';
import type { ConfirmationResult } from '../../services/firebase';
import { useAlert } from '../../components/UI/AlertProvider';
import { featureFlags } from '../../utils/featureFlags';

type RootStackParamList = {
  Login: { userType: 'customer' | 'tradie' };
};

type LoginScreenRouteProp = RouteProp<RootStackParamList, 'Login'>;


export default function LoginScreen() {
  const route = useRoute<LoginScreenRouteProp>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Brand panel beside the form on wide screens (web, tablets).
  const showSidePanel = width >= 900;
  
  // Determine userType from route params or URL
  const getUserType = (): 'customer' | 'tradie' => {
    if (route.params?.userType) {
      return route.params.userType;
    }
    
    if (Platform.OS === 'web') {
      const urlParams = new URLSearchParams(window.location.search);
      const urlUserType = urlParams.get('userType');
      if (urlUserType === 'tradie') {
        return 'tradie';
      }
    }
    
    return 'customer';
  };
  
  const userType = getUserType();
  
  const { setUser } = useAuth();
  const { showAlert } = useAlert();
  
  const [loading, setLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const confirmationRef = useRef<ConfirmationResult | null>(null);

  const { control, handleSubmit, watch, formState: { errors }, setError, clearErrors, reset, setValue } = useForm({
    defaultValues: {
      phoneNumber: '',
      otp: ''
    },
    mode: 'onChange'
  });
  
  const phoneNumber = watch('phoneNumber');
  const otp = watch('otp');

  const validatePhoneNumber = (phone: string) => {
    const phoneRegex = /^(\+61|0)[4-5]\d{8}$/;
    return phoneRegex.test(phone.replace(/\s/g, ''));
  };

  const validateOtp = (otpCode: string) => {
    return otpCode.length === 6 && /^\d+$/.test(otpCode);
  };

  const handleSendOtp = async (data: { phoneNumber: string }) => {
    if (!data.phoneNumber.trim()) {
      setError('phoneNumber', { message: 'Phone number is required' });
      return;
    }
    if (!validatePhoneNumber(data.phoneNumber)) {
      setError('phoneNumber', { message: 'Please enter a valid Australian mobile number' });
      return;
    }
    
    clearErrors('phoneNumber');
    setLoading(true);
    try {
      // Format phone number for Firebase (add +61 prefix). Strip whitespace first,
      // as validatePhoneNumber does, or "0405 724 199" becomes a different account.
      const phone = data.phoneNumber.replace(/\s/g, '');
      const formattedPhone = phone.startsWith('0')
        ? '+61' + phone.substring(1)
        : phone.startsWith('+61')
        ? phone
        : '+61' + phone;
      
      // Web uses an invisible reCAPTCHA (skipped when SKIP_CAPTCHA is set, e.g.
      // against the auth emulator); native SDKs verify the app themselves.
      confirmationRef.current = await sendPhoneOtp(formattedPhone, { skipCaptcha: featureFlags.skipCaptcha });
      

      // Clear OTP field when switching to OTP screen
      setTimeout(() => setValue('otp', ''), 100);
      clearErrors('otp');
      setOtpSent(true);
      showAlert('OTP Sent', 'Please check your phone for the verification code', undefined, { tone: 'success' });
    } catch (error) {
      secureError('Error sending OTP:', error);
      showAlert('Error', 'Failed to send OTP. Please try again.', undefined, { tone: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (data: { otp: string }) => {
    if (!data.otp.trim()) {
      setError('otp', { message: 'OTP is required' });
      return;
    }
    if (!validateOtp(data.otp)) {
      setError('otp', { message: 'Please enter a valid 6-digit OTP' });
      return;
    }
    
    clearErrors('otp');
    setLoading(true);
    try {
      const confirmationResult = confirmationRef.current;
      if (!confirmationResult) {
        throw new Error('No confirmation result found');
      }
      
      const result = await confirmationResult.confirm(data.otp);
      const firebaseUser = result.user;
      

      
      // Create or get user document in Firestore
      const userDocRef = doc(db, 'users', firebaseUser.uid);
      let userData;
      
      const userDoc = await getDoc(userDocRef);
      
      if (!userDoc.exists()) {
        // Create new user
        userData = {
          id: firebaseUser.uid,
          phoneNumber: phoneNumber.replace(/\s/g, ''),
          userType: userType,
          onboardingCompleted: userType === 'customer', // Customers complete onboarding immediately
          createdAt: new Date(),
          updatedAt: new Date(),
          firstName: '',
          lastName: '',
          email: '',
          ...(userType === 'customer' ? {
            streetAddress: '',
            suburb: '',
            state: '',
            postcode: ''
          } : {
            insuranceDetails: {
              provider: '',
              policyNumber: '',
              expiryDate: new Date(),
              coverageAmount: 0
            },
            interestedSuburbs: [],
            interestedTrades: [],
            rating: 0,
            totalJobs: 0,
            // The $10 signup bonus is credited server-side by completeOnboarding.
            walletBalance: 0,
            isApproved: false
          })
        };
        
        await setDoc(userDocRef, userData);

      } else {
        userData = { id: firebaseUser.uid, ...userDoc.data() };
      }
      
      secureLog('LOGIN SUCCESS - User created/found:', userData);
      secureLog('LOGIN SUCCESS - UserType:', userData.userType);
      secureLog('LOGIN SUCCESS - OnboardingCompleted:', userData.onboardingCompleted);
      
      // Manually update the AuthContext with the user data
      setUser(userData);
      secureLog('LOGIN SUCCESS - User set in AuthContext');
    } catch (error) {
      secureError('Error verifying OTP:', error);
      showAlert('Error', 'Invalid OTP. Please try again.', undefined, { tone: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const isTradie = userType === 'tradie';
  const intro = isTradie
    ? { title: 'Find work near you', subtitle: 'Browse jobs for free, unlock the ones you want and send quotes.', icon: Wrench }
    : userType === 'customer'
      ? { title: 'Get quotes for your job', subtitle: 'Post for free and compare quotes from local tradies.', icon: Home }
      : { title: 'Welcome back', subtitle: 'Sign in with your mobile number.', icon: Phone };
  const IntroIcon = intro.icon;

  const form = (
    <View style={[styles.loginForm, !showSidePanel && styles.loginFormPhone]}>
      <Text style={styles.formTitle}>{otpSent ? 'Enter your code' : 'Sign in or sign up'}</Text>
      <Text style={styles.formSubtitle}>
        {otpSent
          ? `We sent a 6-digit code to ${watch('phoneNumber')}`
          : "Enter your mobile number. We'll text you a code."}
      </Text>

      {!otpSent ? (
        <>
          <Controller
            control={control}
            name="phoneNumber"
            render={({ field: { onChange, value } }) => (
              <Input
                label="Mobile Number"
                placeholder="0412 345 678"
                value={value}
                onChangeText={onChange}
                keyboardType="phone-pad"
                autoComplete="tel"
                style={[styles.input, errors.phoneNumber && styles.errorInput]}
                onSubmitEditing={() => handleSubmit(handleSendOtp)()}
                returnKeyType="send"
              />
            )}
          />
          {errors.phoneNumber && <Text style={styles.errorText}>{errors.phoneNumber.message}</Text>}
          <Button title="Send OTP" onPress={handleSubmit(handleSendOtp)} loading={loading} fullWidth size="large" style={styles.button} />
        </>
      ) : (
        <>
          <Controller
            control={control}
            name="otp"
            render={({ field: { onChange, value } }) => (
              <Input
                label="Verification Code"
                placeholder="123456"
                value={value}
                onChangeText={onChange}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                maxLength={6}
                style={[styles.input, errors.otp && styles.errorInput]}
                onSubmitEditing={() => handleSubmit(handleVerifyOtp)()}
                returnKeyType="send"
              />
            )}
          />
          {errors.otp && <Text style={styles.errorText}>{errors.otp.message}</Text>}
          <Button title="Verify & Login" onPress={handleSubmit(handleVerifyOtp)} loading={loading} fullWidth size="large" style={styles.button} />
          <Button
            title="Use a different number"
            onPress={() => {
              setOtpSent(false);
              setValue('otp', '');
              clearErrors();
            }}
            variant="ghost"
            fullWidth
            style={styles.resendButton}
          />
        </>
      )}
    </View>
  );

  const recaptcha = Platform.OS === 'web' ? (
    <View style={{ position: 'absolute', top: -1000, left: -1000 }}>
      <div id="recaptcha-container"></div>
    </View>
  ) : null;

  if (showSidePanel) {
    return (
      <View style={styles.webContainer}>
        <View style={styles.leftSide}>
          <View style={styles.leftContent}>
            <View style={styles.leftIcon}><IntroIcon size={28} color={theme.colors.primary} /></View>
            <Text style={styles.leftTitle}>{intro.title}</Text>
            <Text style={styles.leftSubtitle}>{intro.subtitle}</Text>
            <View style={styles.features}>
              <View style={styles.feature}>
                <Phone size={20} color={theme.colors.accent} />
                <Text style={styles.featureText}>No passwords: sign in with a text code</Text>
              </View>
              <View style={styles.feature}>
                <Shield size={20} color={theme.colors.accent} />
                <Text style={styles.featureText}>Your number stays private until you choose to share it</Text>
              </View>
            </View>
          </View>
        </View>
        <View style={styles.rightSide}>{form}</View>
        {recaptcha}
      </View>
    );
  }

  return (
    <View style={styles.mobileContainer}>
      <ScrollView
        contentContainerStyle={[styles.mobileContent, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.mobileHeader}>
          <View style={styles.leftIcon}><IntroIcon size={24} color={theme.colors.primary} /></View>
          <Text style={styles.mobileTitle}>{intro.title}</Text>
          <Text style={styles.mobileSubtitle}>{intro.subtitle}</Text>
        </View>
        {form}
      </ScrollView>
      {recaptcha}
    </View>
  );
}

const styles = StyleSheet.create({
  webContainer: { flex: 1, flexDirection: 'row', backgroundColor: theme.colors.background },
  leftSide: { flex: 1, backgroundColor: theme.colors.primary, justifyContent: 'center', padding: 48 },
  leftContent: { maxWidth: 440, alignSelf: 'center' },
  leftIcon: {
    width: 52, height: 52, borderRadius: 14, backgroundColor: theme.colors.accent,
    alignItems: 'center', justifyContent: 'center', marginBottom: 24,
  },
  leftTitle: { color: '#FFFFFF', fontSize: 36, lineHeight: 42, fontWeight: '800', letterSpacing: -0.8 },
  leftSubtitle: { color: 'rgba(255,255,255,0.75)', fontSize: 17, lineHeight: 26, marginTop: 12 },
  features: { marginTop: 36, gap: 16 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureText: { color: 'rgba(255,255,255,0.9)', fontSize: 15, flexShrink: 1 },
  rightSide: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  loginForm: {
    width: '100%', maxWidth: 420, backgroundColor: theme.colors.surface, borderRadius: 20, padding: 32,
    borderWidth: 1, borderColor: theme.colors.border.light,
  },
  loginFormPhone: { padding: 24 },
  formTitle: { fontSize: 24, fontWeight: '800', color: theme.colors.text.primary, letterSpacing: -0.3 },
  formSubtitle: { fontSize: 15, lineHeight: 22, color: theme.colors.text.secondary, marginTop: 6, marginBottom: 24 },
  input: {},
  errorInput: { borderColor: theme.colors.error },
  errorText: { color: theme.colors.error, fontSize: 13, marginTop: -8, marginBottom: 8 },
  button: { marginTop: 8 },
  resendButton: { marginTop: 8 },
  mobileContainer: { flex: 1, backgroundColor: theme.colors.primary },
  mobileContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  mobileHeader: { marginBottom: 24 },
  mobileTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  mobileSubtitle: { color: 'rgba(255,255,255,0.75)', fontSize: 16, lineHeight: 24, marginTop: 8 },
});
