import React from 'react';
import { View, Text, Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { theme } from '../../theme/theme';

export interface ChipOption<V extends string> {
  value: V | null;
  label: string;
}

interface FilterChipsProps<V extends string> {
  /** Accessible name for the group, e.g. "User type". */
  label: string;
  options: ChipOption<V>[];
  value: V | null;
  onChange: (value: V | null) => void;
  /** Test ID prefix; each chip gets `<prefix>-<value or all>`. */
  testIDPrefix: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * One-tap filter: a wrapping row of chips, exactly one selected. Used instead
 * of a dropdown when there are only a handful of options (fewer clicks).
 */
export function FilterChips<V extends string>({ label, options, value, onChange, testIDPrefix, style }: FilterChipsProps<V>) {
  return (
    <View style={[styles.row, style]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value ?? 'all'}
            testID={`${testIDPrefix}-${o.value ?? 'all'}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${label}: ${o.label}`}
            onPress={() => onChange(o.value)}
            style={({ hovered }: any) => [styles.chip, selected && styles.chipActive, hovered && !selected && styles.chipHover]}
          >
            <Text style={[styles.text, selected && styles.textActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
    backgroundColor: theme.colors.surface,
  },
  chipActive: {
    borderColor: theme.colors.secondary,
    backgroundColor: theme.colors.secondary,
  },
  chipHover: {
    borderColor: theme.colors.border.medium,
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.text.secondary,
  },
  textActive: {
    color: '#FFFFFF',
  },
});
