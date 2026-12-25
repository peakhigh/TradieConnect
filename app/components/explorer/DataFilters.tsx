import React from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { DataFilters as DataFiltersType } from '../../types/explorer';
import { COMMON_TRADES } from '../../config/trades';
import { theme } from '../../theme/theme';

interface DataFiltersProps {
  filters: DataFiltersType;
  onFiltersChange: (filters: DataFiltersType) => void;
}

const URGENCY_LEVELS = [
  { value: 'urgent', label: 'Urgent', color: '#DC2626' },
  { value: 'high', label: 'High', color: '#EA580C' },
  { value: 'medium', label: 'Medium', color: '#D97706' },
  { value: 'low', label: 'Low', color: '#16A34A' },
] as const;

/** Budget bands; max 5000 means "no upper limit" (the default in the service). */
const BUDGETS = [
  { label: 'Any', min: 0, max: 5000 },
  { label: 'Under $500', min: 0, max: 500 },
  { label: '$500 – $2k', min: 500, max: 2000 },
  { label: '$2k – $5k', min: 2000, max: 5000 },
];

/** Hours; 24 is the "any time" default. */
const POSTED = [
  { label: 'Any time', hours: 24 },
  { label: 'Last 12h', hours: 12 },
  { label: 'Last 6h', hours: 6 },
  { label: 'Last hour', hours: 1 },
];

function Chip({ label, active, onPress, color }: { label: string; active: boolean; onPress: () => void; color?: string }) {
  const tint = color || theme.colors.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.chip, active && { backgroundColor: tint, borderColor: tint }]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export default function DataFilters({ filters, onFiltersChange }: DataFiltersProps) {
  const toggleTrade = (trade: string) => {
    const trades = filters.trades.includes(trade)
      ? filters.trades.filter((t) => t !== trade)
      : [...filters.trades, trade];
    onFiltersChange({ ...filters, trades });
  };

  const toggleUrgency = (urgency: DataFiltersType['urgency'][number]) => {
    const list = filters.urgency.includes(urgency)
      ? filters.urgency.filter((u) => u !== urgency)
      : [...filters.urgency, urgency];
    onFiltersChange({ ...filters, urgency: list });
  };

  const setPostcode = (text: string) => {
    const postcode = text.replace(/[^0-9]/g, '').slice(0, 4);
    onFiltersChange({ ...filters, location: { ...filters.location, postcode } });
  };

  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Trades</Text>
        <View style={styles.wrap}>
          {COMMON_TRADES.map((trade) => {
            const key = trade.toLowerCase();
            return <Chip key={trade} label={trade} active={filters.trades.includes(key)} onPress={() => toggleTrade(key)} />;
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Urgency</Text>
        <View style={styles.wrap}>
          {URGENCY_LEVELS.map((level) => (
            <Chip
              key={level.value}
              label={level.label}
              color={level.color}
              active={filters.urgency.includes(level.value)}
              onPress={() => toggleUrgency(level.value)}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Budget</Text>
        <View style={styles.wrap}>
          {BUDGETS.map((b) => (
            <Chip
              key={b.label}
              label={b.label}
              active={filters.budget.min === b.min && filters.budget.max === b.max}
              onPress={() => onFiltersChange({ ...filters, budget: { min: b.min, max: b.max } })}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Postcode</Text>
        <TextInput
          value={filters.location.postcode}
          onChangeText={setPostcode}
          placeholder="All areas"
          placeholderTextColor={theme.colors.text.tertiary}
          keyboardType="number-pad"
          maxLength={4}
          style={styles.input}
          accessibilityLabel="Filter by postcode"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Posted</Text>
        <View style={styles.wrap}>
          {POSTED.map((p) => (
            <Chip
              key={p.label}
              label={p.label}
              active={filters.postedWithin === p.hours}
              onPress={() => onFiltersChange({ ...filters, postedWithin: p.hours })}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  section: { marginBottom: 20 },
  sectionTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.text.primary,
    marginBottom: 10,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: theme.colors.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border.medium,
  },
  chipText: { fontSize: theme.fontSize.xs, fontWeight: '600', color: theme.colors.text.secondary },
  chipTextActive: { color: '#FFFFFF' },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: theme.colors.border.medium,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: theme.fontSize.md,
    color: theme.colors.text.primary,
    backgroundColor: theme.colors.surface,
    maxWidth: 200,
  },
});
