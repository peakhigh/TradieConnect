import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Platform, Pressable } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Wrench, ArrowRight } from 'lucide-react-native';
import { theme } from '../theme/theme';
import { useResponsive } from '../hooks/useResponsive';

type Role = 'customer' | 'tradie';

const OPTIONS: { role: Role; title: string; text: string; icon: React.ComponentType<any>; tint: string }[] = [
  {
    role: 'customer',
    title: "I'm a customer",
    text: 'Post a job for free and compare quotes from local tradies.',
    icon: Home,
    tint: theme.colors.secondary,
  },
  {
    role: 'tradie',
    title: "I'm a tradie",
    text: 'Browse jobs near you, unlock the ones you want and send quotes.',
    icon: Wrench,
    tint: theme.colors.accent,
  },
];

export default function UserTypeSelectionScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { isPhone, gutter } = useResponsive();

  const choose = (userType: Role) => navigation.navigate('Login', { userType });

  // /select#customer or /select#tradie skips straight to sign-in (web links).
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const hash = window.location.hash.replace('#', '');
    if (hash === 'customer' || hash === 'tradie') choose(hash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingHorizontal: gutter, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 48 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          <View style={styles.logo}><Wrench size={22} color={theme.colors.primary} /></View>
          <Text style={[styles.title, isPhone && styles.titlePhone]}>How will you use TradieConnect?</Text>
          <Text style={styles.subtitle}>Pick one to sign in or create your account.</Text>

          <View style={[styles.options, isPhone && styles.optionsStack]}>
            {OPTIONS.map(({ role, title, text, icon: Icon, tint }) => (
              <Pressable
                key={role}
                onPress={() => choose(role)}
                accessibilityRole="button"
                testID={`btn-continue-as-${role}`}
                style={({ hovered, pressed }: any) => [styles.card, !isPhone && styles.cardWide, hovered && styles.cardHover, pressed && { opacity: 0.9 }]}
              >
                <View style={[styles.icon, { backgroundColor: tint + '22' }]}><Icon size={26} color={tint} /></View>
                <Text style={styles.cardTitle}>{title}</Text>
                <Text style={styles.cardText}>{text}</Text>
                <View style={styles.cardCta}>
                  <Text style={styles.cardCtaText}>Continue</Text>
                  <ArrowRight size={16} color={theme.colors.primary} />
                </View>
              </Pressable>
            ))}
          </View>

          <Pressable onPress={() => navigation.navigate('Login')} accessibilityRole="link" style={styles.signIn}>
            <Text style={styles.signInText}>Already have an account? <Text style={styles.signInLink}>Sign in</Text></Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.primary },
  scroll: { flexGrow: 1, justifyContent: 'center' },
  inner: { width: '100%', maxWidth: 860, alignSelf: 'center', alignItems: 'center' },
  logo: { width: 48, height: 48, borderRadius: 14, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  title: { color: '#FFFFFF', fontSize: 36, fontWeight: '800', letterSpacing: -0.8, textAlign: 'center' },
  titlePhone: { fontSize: 28 },
  subtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 16, marginTop: 10, textAlign: 'center' },
  options: { flexDirection: 'row', gap: 20, marginTop: 36, width: '100%' },
  optionsStack: { flexDirection: 'column', gap: 14 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 24, borderWidth: 2, borderColor: 'transparent' },
  cardWide: { flex: 1, padding: 28 },
  cardHover: { borderColor: theme.colors.accent },
  icon: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  cardTitle: { fontSize: 20, fontWeight: '800', color: theme.colors.text.primary },
  cardText: { fontSize: 15, lineHeight: 22, color: theme.colors.text.secondary, marginTop: 6 },
  cardCta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18 },
  cardCtaText: { fontSize: 15, fontWeight: '700', color: theme.colors.primary },
  signIn: { marginTop: 28, padding: 8 },
  signInText: { color: 'rgba(255,255,255,0.75)', fontSize: 15 },
  signInLink: { color: '#FFFFFF', fontWeight: '700' },
});
