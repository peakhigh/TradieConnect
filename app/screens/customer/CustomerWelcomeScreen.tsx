import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { Wrench } from 'lucide-react-native';
import { Input } from '../../components/UI/Input';
import { SimpleButton as Button } from '../../components/UI/SimpleButton';
import { useAuth } from '../../context/AuthContext';
import { db, doc, updateDoc, serverTimestamp } from '../../services/firebase';
import { useResponsive } from '../../hooks/useResponsive';
import { theme } from '../../theme/theme';

/**
 * One short question screen after a customer's first sign-in: first name
 * (required) and home postcode (optional, pre-fills job posts). AppNavigator
 * shows it while the customer has no first name, so it appears once.
 */
export default function CustomerWelcomeScreen() {
  const { user, setUser, signOut } = useAuth();
  const { isPhone } = useResponsive();
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [postcode, setPostcode] = useState(user?.postcode || '');
  const [errors, setErrors] = useState<{ firstName?: string; postcode?: string; save?: string }>({});
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!user || saving) return;
    const name = firstName.trim();
    const pc = postcode.trim();
    const next: typeof errors = {};
    if (!name) next.firstName = 'Please tell us your first name.';
    if (pc && !/^\d{4}$/.test(pc)) next.postcode = 'Enter a 4-digit postcode, or leave it empty.';
    setErrors(next);
    if (next.firstName || next.postcode) return;

    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.id), {
        firstName: name,
        ...(pc ? { postcode: pc } : {}),
        updatedAt: serverTimestamp(),
      });
      // The profile listener in AuthContext will confirm this; switch now so
      // the dashboard opens straight away.
      setUser({ ...user, firstName: name, ...(pc ? { postcode: pc } : {}) });
    } catch (e) {
      console.error('Error saving welcome details:', e);
      setErrors({ save: 'Could not save. Check your connection and try again.' });
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.scroll, isPhone && styles.scrollPhone]} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, isPhone && styles.cardPhone]} testID="screen-customer-welcome">
          <View style={styles.logo}>
            <Wrench size={22} color="#FFFFFF" />
          </View>
          <Text style={styles.eyebrow}>Welcome to TradieConnect</Text>
          <Text style={styles.title}>What should we call you?</Text>
          <Text style={styles.subtitle}>Tradies see your first name in messages. That's all we need to start.</Text>

          <Input
            testID="input-first-name"
            label="First name"
            isRequired
            value={firstName}
            onChangeText={(t) => { setFirstName(t); if (errors.firstName) setErrors((e) => ({ ...e, firstName: undefined })); }}
            placeholder="e.g. Sarah"
            autoCapitalize="words"
            autoComplete="given-name"
            textContentType="givenName"
            returnKeyType="next"
            autoFocus
            error={errors.firstName}
          />
          <Input
            testID="input-home-postcode"
            label="Home postcode (optional)"
            value={postcode}
            onChangeText={(t) => {
              setPostcode(t.replace(/[^0-9]/g, '').slice(0, 4));
              if (errors.postcode) setErrors((e) => ({ ...e, postcode: undefined }));
            }}
            placeholder="e.g. 2026"
            keyboardType="number-pad"
            maxLength={4}
            returnKeyType="done"
            onSubmitEditing={save}
            error={errors.postcode}
            helperText={errors.postcode ? undefined : 'We fill it in when you post a job. You can change it each time.'}
          />

          {errors.save ? <Text style={styles.saveError}>{errors.save}</Text> : null}

          <Button title="Continue" onPress={save} loading={saving} fullWidth size="large" testID="btn-save-welcome" style={styles.button} />

          <Pressable onPress={() => signOut().catch(() => undefined)} style={styles.signOut} accessibilityRole="button" testID="btn-welcome-sign-out">
            <Text style={styles.signOutText}>Not you? Sign out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scrollPhone: { justifyContent: 'flex-start', padding: 0 },
  card: {
    width: '100%', maxWidth: 440, padding: 32, borderRadius: 20,
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border.light,
    shadowColor: '#0F172A', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.08, shadowRadius: 32, elevation: 4,
  },
  cardPhone: { maxWidth: undefined, flexGrow: 1, borderRadius: 0, borderWidth: 0, padding: 24, paddingTop: 56, shadowOpacity: 0, elevation: 0 },
  logo: {
    width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.colors.accent, marginBottom: 20,
  },
  eyebrow: { fontSize: theme.fontSize.xs, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', color: theme.colors.accent, marginBottom: 6 },
  title: { fontSize: 26, fontWeight: '800', color: theme.colors.text.primary, letterSpacing: -0.3 },
  subtitle: { fontSize: theme.fontSize.sm, lineHeight: 20, color: theme.colors.text.secondary, marginTop: 6, marginBottom: 24 },
  saveError: { fontSize: theme.fontSize.sm, color: theme.colors.error, marginBottom: 8 },
  button: { marginTop: 8 },
  signOut: { alignSelf: 'center', paddingVertical: 14, marginTop: 4 },
  signOutText: { fontSize: theme.fontSize.sm, fontWeight: '600', color: theme.colors.text.tertiary },
});
