import React from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Plus, ArrowRight } from 'lucide-react-native';
import { theme } from '../../../theme/theme';
import { useResponsive } from '../../../hooks/useResponsive';

/** Trades offered as one-tap starts. The rest are one tap away in the form. */
export const QUICK_TRADES = ['Plumbing', 'Electrical', 'Carpentry', 'Painting', 'Handyman', 'Cleaning'];

const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

interface DashboardHeroProps {
  greeting: string;
  status?: string;
  /** Open the job form, optionally with a trade already picked. */
  onPostJob: (trade?: string) => void;
  /** Shorter version for the busy split view, where height matters. */
  compact?: boolean;
}

/**
 * Top of the customer home: who/where you are, and the quickest way to start
 * a new job (pick a trade, land in the form with it chosen).
 */
export function DashboardHero({ greeting, status, onPostJob, compact }: DashboardHeroProps) {
  const { isPhone, isDesktop } = useResponsive();
  const row = isDesktop;
  const trades = isPhone ? QUICK_TRADES.slice(0, 4) : QUICK_TRADES;

  const chips = trades.map((t) => (
    <Pressable
      key={t}
      onPress={() => onPostJob(t)}
      style={({ hovered, pressed }: any) => [styles.chip, (hovered || pressed) && styles.chipHover]}
      accessibilityRole="button"
      accessibilityLabel={`Post a ${t} job`}
      testID={`btn-quick-trade-${slug(t)}`}
    >
      <Text style={styles.chipText}>{t}</Text>
    </Pressable>
  ));
  chips.push(
    <Pressable
      key="other"
      onPress={() => onPostJob()}
      style={({ hovered, pressed }: any) => [styles.chip, styles.chipOther, (hovered || pressed) && styles.chipOtherHover]}
      accessibilityRole="button"
      accessibilityLabel="Post a job"
      testID="btn-quick-trade-other"
    >
      <Plus size={14} color={theme.colors.primary} />
      <Text style={[styles.chipText, styles.chipOtherText]}>Something else</Text>
    </Pressable>
  );

  return (
    <View style={[styles.hero, row && styles.heroRow, compact && styles.heroCompact, isPhone && styles.heroPhone]} testID="dashboard-hero">
      {/* Soft shapes for depth; purely decorative. */}
      <View pointerEvents="none" style={[styles.blob, styles.blobA]} />
      <View pointerEvents="none" style={[styles.blob, styles.blobB]} />

      <View style={[styles.textCol, row && styles.textColRow]}>
        <Text style={[styles.greeting, isPhone && styles.greetingPhone]} accessibilityRole="header">{greeting}</Text>
        {status ? <Text style={styles.status}>{status}</Text> : null}
      </View>

      <View style={[styles.postCol, row && styles.postColRow]}>
        <Pressable onPress={() => onPostJob()} style={styles.askRow} accessibilityRole="button" testID="btn-hero-post-job">
          <Text style={styles.ask}>What do you need done?</Text>
          <ArrowRight size={16} color={theme.colors.accent} />
        </Pressable>
        {isPhone ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, styles.chipsPhone]} style={styles.chipScroll}>
            {chips}
          </ScrollView>
        ) : (
          <View style={[styles.chips, styles.chipsWrap]}>{chips}</View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    overflow: 'hidden', borderRadius: 20, padding: 28, marginBottom: 20, gap: 20,
    backgroundColor: theme.colors.primary,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 32 },
  heroCompact: { paddingVertical: 20 },
  heroPhone: { padding: 20, borderRadius: 16, gap: 16 },
  blob: { position: 'absolute', borderRadius: 999 },
  blobA: { width: 260, height: 260, right: -60, top: -120, backgroundColor: 'rgba(245,158,11,0.18)' },
  blobB: { width: 180, height: 180, right: 180, bottom: -120, backgroundColor: 'rgba(255,255,255,0.06)' },

  textCol: { gap: 6 },
  textColRow: { flex: 1, minWidth: 0 },
  greeting: { fontSize: 30, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5 },
  greetingPhone: { fontSize: 24 },
  status: { fontSize: theme.fontSize.md, color: 'rgba(255,255,255,0.78)', lineHeight: 22 },

  postCol: { gap: 10 },
  postColRow: { flex: 1.3, minWidth: 0 },
  askRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  ask: { fontSize: theme.fontSize.sm, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.2 },
  chipScroll: { flexGrow: 0, marginHorizontal: -20 },
  chips: { flexDirection: 'row', gap: 8 },
  chipsWrap: { flexWrap: 'wrap' },
  chipsPhone: { paddingHorizontal: 20 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
  },
  chipHover: { backgroundColor: 'rgba(255,255,255,0.22)' },
  chipText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: '#FFFFFF' },
  chipOther: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  chipOtherHover: { backgroundColor: '#FBBF24' },
  chipOtherText: { color: theme.colors.primary },
});
