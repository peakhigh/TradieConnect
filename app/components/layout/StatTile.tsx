import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { theme } from '../../theme/theme';
import { Card } from './Card';
import { toneColors, Tone } from './tones';
import { useResponsive } from '../../hooks/useResponsive';

interface StatTileProps {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  tone?: Tone;
  hint?: string;
  onPress?: () => void;
  testID?: string;
}

/** A single headline metric: icon, big value, label and an optional hint. */
export function StatTile({ label, value, icon: Icon, tone = 'info', hint, onPress, testID }: StatTileProps) {
  const c = toneColors[tone];
  const { isPhone } = useResponsive();
  return (
    <Card onPress={onPress} padding={18} style={styles.card} accessibilityLabel={`${label}: ${value}`} testID={testID}>
      <View style={styles.top}>
        <Text style={[styles.value, isPhone && styles.valuePhone]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        {Icon ? (
          <View style={[styles.icon, { backgroundColor: c.bg }]}>
            <Icon size={18} color={c.fg} />
          </View>
        ) : null}
      </View>
      <Text style={styles.label} numberOfLines={2}>{label}</Text>
      {hint ? <Text style={styles.hint} numberOfLines={2}>{hint}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 100,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    marginTop: 6,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.text.secondary,
  },
  value: {
    flexShrink: 1,
    fontSize: 28,
    fontWeight: '800',
    color: theme.colors.text.primary,
    letterSpacing: -0.5,
  },
  valuePhone: { fontSize: 22 },
  hint: {
    marginTop: 4,
    fontSize: theme.fontSize.xs,
    color: theme.colors.text.tertiary,
  },
});
