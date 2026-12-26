import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, LayoutChangeEvent } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Wrench, Home, ShieldCheck, Wallet, MessageCircle, Star, BarChart3, RotateCcw,
  CheckCircle2, ArrowRight, ClipboardList, Users, Hammer,
} from 'lucide-react-native';
import { theme } from '../theme/theme';
import { useResponsive } from '../hooks/useResponsive';
import { Grid } from '../components/layout';
import { PhoneDemoNative } from '../components/UI/PhoneDemoNative';

const NAVY = theme.colors.primary;
const AMBER = theme.colors.accent;

type Section = 'how' | 'pricing';

/**
 * Public landing page. Every claim here is something the product actually
 * does (see functions/: unlock fee, refunds, signup bonus, admin approval) —
 * no invented user counts, ratings or testimonials.
 */
export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { isPhone, isDesktop, gutter } = useResponsive();
  const scrollRef = useRef<ScrollView>(null);
  const [offsets, setOffsets] = useState<Record<Section, number>>({ how: 0, pricing: 0 });

  const start = (userType: 'customer' | 'tradie') => navigation.navigate('Login', { userType });
  const signIn = () => navigation.navigate('Login');
  const jump = (s: Section) => scrollRef.current?.scrollTo({ y: Math.max(0, offsets[s] - 72), animated: true });
  const track = (s: Section) => (e: LayoutChangeEvent) => {
    const y = e.nativeEvent.layout.y;
    setOffsets((prev) => (prev[s] === y ? prev : { ...prev, [s]: y }));
  };

  const inner = [styles.inner, { paddingHorizontal: gutter }];

  return (
    <View style={styles.root}>
      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top }]}>
        <View style={[inner, styles.topBarRow]}>
          <View style={styles.brand}>
            <View style={styles.logo}><Wrench size={18} color={NAVY} /></View>
            <Text style={styles.brandText}>TradieConnect</Text>
          </View>
          <View style={styles.topActions}>
            {!isPhone ? (
              <>
                <NavLink label="How it works" onPress={() => jump('how')} />
                <NavLink label="Pricing" onPress={() => jump('pricing')} />
              </>
            ) : null}
            <Pressable onPress={signIn} style={styles.signIn} accessibilityRole="button" testID="btn-sign-in">
              <Text style={styles.signInText}>Sign in</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={styles.hero}>
          <View style={[inner, styles.heroRow, !isDesktop && styles.heroStack]}>
            <View style={[styles.heroCopy, isDesktop && { paddingRight: 48 }]}>
              <View style={styles.pill}>
                <View style={styles.pillDot} />
                <Text style={styles.pillText}>Local tradies, real quotes</Text>
              </View>
              <Text style={[styles.heroTitle, isPhone && styles.heroTitlePhone]}>
                Get your job done by a tradie who wants it.
              </Text>
              <Text style={styles.heroSubtitle}>
                Post what needs doing for free. Tradies near you send quotes, you compare them side by side,
                chat, and pick the one that fits.
              </Text>
              <View style={[styles.ctaRow, isPhone && styles.ctaStack]}>
                <Pressable
                  onPress={() => start('customer')}
                  style={({ hovered }: any) => [styles.ctaPrimary, hovered && styles.ctaPrimaryHover]}
                  accessibilityRole="button"
                  testID="btn-post-a-job"
                >
                  <Home size={18} color={NAVY} />
                  <Text style={styles.ctaPrimaryText}>Post a job — free</Text>
                </Pressable>
                <Pressable
                  onPress={() => start('tradie')}
                  style={({ hovered }: any) => [styles.ctaGhost, hovered && styles.ctaGhostHover]}
                  accessibilityRole="button"
                  testID="btn-find-work"
                >
                  <Hammer size={18} color="#FFFFFF" />
                  <Text style={styles.ctaGhostText}>Find work</Text>
                </Pressable>
              </View>
              <View style={styles.heroFacts}>
                <Fact text="Free for customers" />
                <Fact text="$10 credit for new tradies" />
                <Fact text="Unlock fees refunded if the job is cancelled or expires" />
              </View>
            </View>
            <View style={[styles.heroDemo, !isDesktop && { marginTop: 32 }]}>
              <PhoneDemoNative />
            </View>
          </View>
        </View>

        {/* How it works */}
        <View style={styles.section} onLayout={track('how')}>
          <View style={inner}>
            <SectionTitle eyebrow="How it works" title="Three steps for each side" />
            <Grid columns={{ phone: 1, desktop: 2 }} gap={20}>
              <StepsCard
                tone="customer"
                title="If you need work done"
                steps={[
                  { icon: ClipboardList, title: 'Describe the job', text: 'Trades, postcode, urgency, photos or a voice note. Posting is free.' },
                  { icon: Users, title: 'Compare quotes', text: 'See price, materials, labour and timeline from each tradie in one place.' },
                  { icon: CheckCircle2, title: 'Pick and chat', text: 'Accept the quote you like, message the tradie and leave a review when done.' },
                ]}
              />
              <StepsCard
                tone="tradie"
                title="If you're a tradie"
                steps={[
                  { icon: BarChart3, title: 'Browse jobs free', text: 'Filter by trade, postcode, budget and urgency, with competition and price insights.' },
                  { icon: Wallet, title: 'Unlock for $0.50', text: 'See the full job and quote it. Lose the job and the fee comes back to your wallet.' },
                  { icon: MessageCircle, title: 'Win and grow', text: 'Chat with the customer, finish the job and build your reviews.' },
                ]}
              />
            </Grid>
          </View>
        </View>

        {/* What you get */}
        <View style={[styles.section, styles.sectionAlt]}>
          <View style={inner}>
            <SectionTitle eyebrow="Built in" title="What the app does for you" />
            <Grid columns={{ phone: 1, tablet: 2, desktop: 3 }} gap={16}>
              <Feature icon={ShieldCheck} title="Reviewed tradies" text="Tradie accounts are checked by our team before they can quote." />
              <Feature icon={MessageCircle} title="Chat in the app" text="Talk through the details and share photos with the tradie in one thread." />
              <Feature icon={Star} title="Real reviews" text="Only customers whose job was completed can review the tradie." />
              <Feature icon={BarChart3} title="Market insights" text="Tradies see demand and accepted job values by suburb and trade." />
              <Feature icon={RotateCcw} title="Fair unlock fees" text="Just $0.50 to unlock a job. If the customer cancels it or it expires, everyone who unlocked it gets the fee back automatically." />
              <Feature icon={Wallet} title="Simple wallet" text="Top up from $5, see every charge and refund in one list." />
            </Grid>
          </View>
        </View>

        {/* Pricing */}
        <View style={styles.section} onLayout={track('pricing')}>
          <View style={inner}>
            <SectionTitle eyebrow="Pricing" title="No subscriptions, no lock-in" />
            <Grid columns={{ phone: 1, tablet: 2 }} gap={20}>
              <PriceCard
                title="Customers"
                price="Free"
                note="always"
                items={['Post as many jobs as you like', 'Unlimited quotes', 'Chat with tradies', 'Review completed jobs']}
                cta="Post a job"
                onPress={() => start('customer')}
              />
              <PriceCard
                highlight
                title="Tradies"
                price="$0.50"
                note="per job unlocked"
                items={['Browse every job free', '$10 credit when you sign up', 'Refund if the job is cancelled or expires', '5% commission only on completed jobs', 'Top up from $5']}
                cta="Start finding work"
                onPress={() => start('tradie')}
              />
            </Grid>
          </View>
        </View>

        {/* Closing CTA */}
        <View style={styles.closing}>
          <View style={[inner, styles.closingInner, isPhone && styles.ctaStack]}>
            <Text style={[styles.closingTitle, isPhone && { textAlign: 'center' }]}>Ready when you are.</Text>
            <Pressable onPress={() => start('customer')} style={styles.ctaPrimary} accessibilityRole="button">
              <Text style={styles.ctaPrimaryText}>Get started</Text>
              <ArrowRight size={18} color={NAVY} />
            </Pressable>
          </View>
        </View>

        <View style={[styles.footer, { paddingBottom: 24 + insets.bottom }]}>
          <View style={[inner, styles.footerRow, isPhone && styles.footerStack]}>
            <View style={styles.brand}>
              <View style={[styles.logo, styles.logoSmall]}><Wrench size={14} color={NAVY} /></View>
              <Text style={styles.footerBrand}>TradieConnect</Text>
            </View>
            <Text style={styles.footerText}>© {new Date().getFullYear()} TradieConnect · Made in Australia</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function NavLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ hovered }: any) => [styles.navLink, hovered && { opacity: 0.7 }]} accessibilityRole="link">
      <Text style={styles.navLinkText}>{label}</Text>
    </Pressable>
  );
}

function Fact({ text }: { text: string }) {
  return (
    <View style={styles.fact}>
      <CheckCircle2 size={16} color={AMBER} />
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

function StepsCard({ title, steps, tone }: {
  title: string;
  tone: 'customer' | 'tradie';
  steps: { icon: React.ComponentType<any>; title: string; text: string }[];
}) {
  const tint = tone === 'customer' ? theme.colors.secondary : AMBER;
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {steps.map((s, i) => {
        const Icon = s.icon;
        return (
          <View key={s.title} style={[styles.step, i > 0 && styles.stepBorder]}>
            <View style={[styles.stepIcon, { backgroundColor: tint + '1A' }]}><Icon size={20} color={tint} /></View>
            <View style={styles.flex}>
              <Text style={styles.stepTitle}>{i + 1}. {s.title}</Text>
              <Text style={styles.stepText}>{s.text}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Feature({ icon: Icon, title, text }: { icon: React.ComponentType<any>; title: string; text: string }) {
  return (
    <View style={[styles.card, styles.feature]}>
      <View style={styles.featureIcon}><Icon size={22} color={NAVY} /></View>
      <Text style={styles.featureTitle}>{title}</Text>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

function PriceCard({ title, price, note, items, cta, onPress, highlight }: {
  title: string; price: string; note: string; items: string[]; cta: string; onPress: () => void; highlight?: boolean;
}) {
  const fg = highlight ? '#FFFFFF' : theme.colors.text.primary;
  const sub = highlight ? 'rgba(255,255,255,0.75)' : theme.colors.text.secondary;
  return (
    <View style={[styles.card, styles.price, highlight && styles.priceHighlight]}>
      <Text style={[styles.priceTitle, { color: sub }]}>{title}</Text>
      <View style={styles.priceRow}>
        <Text style={[styles.priceValue, { color: fg }]}>{price}</Text>
        <Text style={[styles.priceNote, { color: sub }]}>{note}</Text>
      </View>
      <View style={styles.priceList}>
        {items.map((item) => (
          <View key={item} style={styles.fact}>
            <CheckCircle2 size={16} color={highlight ? AMBER : theme.colors.success} />
            <Text style={[styles.priceItem, { color: fg }]}>{item}</Text>
          </View>
        ))}
      </View>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ hovered }: any) => [styles.priceCta, highlight ? styles.priceCtaLight : styles.priceCtaDark, hovered && { opacity: 0.9 }]}
      >
        <Text style={[styles.priceCtaText, { color: highlight ? NAVY : '#FFFFFF' }]}>{cta}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  flex: { flex: 1 },
  inner: { width: '100%', maxWidth: 1200, alignSelf: 'center' },

  topBar: { backgroundColor: NAVY, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  topBarRow: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 34, height: 34, borderRadius: 10, backgroundColor: AMBER, alignItems: 'center', justifyContent: 'center' },
  logoSmall: { width: 26, height: 26, borderRadius: 8 },
  brandText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navLink: { paddingHorizontal: 12, paddingVertical: 8 },
  navLinkText: { color: 'rgba(255,255,255,0.85)', fontSize: 15, fontWeight: '600' },
  signIn: { paddingHorizontal: 16, height: 38, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', justifyContent: 'center' },
  signInText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },

  hero: { backgroundColor: NAVY, paddingTop: 40, paddingBottom: 64 },
  heroRow: { flexDirection: 'row', alignItems: 'center' },
  heroStack: { flexDirection: 'column', alignItems: 'stretch' },
  heroCopy: { flex: 1 },
  heroDemo: { flex: 1, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)', marginBottom: 20 },
  pillDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: AMBER },
  pillText: { color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '600' },
  heroTitle: { color: '#FFFFFF', fontSize: 52, lineHeight: 58, fontWeight: '800', letterSpacing: -1.2 },
  heroTitlePhone: { fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  heroSubtitle: { marginTop: 18, color: 'rgba(255,255,255,0.78)', fontSize: 18, lineHeight: 28, maxWidth: 560 },
  ctaRow: { flexDirection: 'row', gap: 12, marginTop: 32, flexWrap: 'wrap' },
  ctaStack: { flexDirection: 'column', alignItems: 'stretch' },
  ctaPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, paddingHorizontal: 24, borderRadius: 12, backgroundColor: AMBER },
  ctaPrimaryHover: { backgroundColor: '#FBBF24' },
  ctaPrimaryText: { color: NAVY, fontSize: 16, fontWeight: '800' },
  ctaGhost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, paddingHorizontal: 24, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  ctaGhostHover: { backgroundColor: 'rgba(255,255,255,0.08)' },
  ctaGhostText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  heroFacts: { marginTop: 28, gap: 10 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  factText: { color: 'rgba(255,255,255,0.85)', fontSize: 15 },

  section: { paddingVertical: 64 },
  sectionAlt: { backgroundColor: theme.colors.surface, borderTopWidth: 1, borderBottomWidth: 1, borderColor: theme.colors.border.light },
  sectionHead: { marginBottom: 28 },
  eyebrow: { color: theme.colors.secondary, fontSize: 13, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  sectionTitle: { color: theme.colors.text.primary, fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.6 },

  card: { backgroundColor: theme.colors.surface, borderRadius: 20, borderWidth: 1, borderColor: theme.colors.border.light, padding: 24 },
  cardTitle: { fontSize: 20, fontWeight: '800', color: theme.colors.text.primary, marginBottom: 8 },
  step: { flexDirection: 'row', gap: 16, paddingVertical: 16 },
  stepBorder: { borderTopWidth: 1, borderTopColor: theme.colors.border.light },
  stepIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.text.primary, marginBottom: 4 },
  stepText: { fontSize: 15, lineHeight: 22, color: theme.colors.text.secondary },

  feature: { backgroundColor: theme.colors.background, height: '100%' },
  featureIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: theme.colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  featureTitle: { fontSize: 17, fontWeight: '700', color: theme.colors.text.primary, marginBottom: 6 },

  price: { padding: 28 },
  priceHighlight: { backgroundColor: NAVY, borderColor: NAVY },
  priceTitle: { fontSize: 14, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 10 },
  priceValue: { fontSize: 44, fontWeight: '800', letterSpacing: -1 },
  priceNote: { fontSize: 15 },
  priceList: { marginTop: 20, marginBottom: 24, gap: 12 },
  priceItem: { fontSize: 15, flexShrink: 1 },
  priceCta: { height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 'auto' },
  priceCtaLight: { backgroundColor: AMBER },
  priceCtaDark: { backgroundColor: NAVY },
  priceCtaText: { fontSize: 16, fontWeight: '800' },

  closing: { backgroundColor: theme.colors.primaryLight, paddingVertical: 48 },
  closingInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  closingTitle: { fontSize: 28, fontWeight: '800', color: NAVY, letterSpacing: -0.4 },

  footer: { backgroundColor: NAVY, paddingTop: 24 },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footerStack: { flexDirection: 'column', gap: 12 },
  footerBrand: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  footerText: { color: 'rgba(255,255,255,0.6)', fontSize: 13 },
});
