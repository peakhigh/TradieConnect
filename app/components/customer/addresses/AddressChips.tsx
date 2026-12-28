import React from 'react';
import { View, Text, Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { theme } from '../../../theme/theme';
import type { SavedAddress } from '../../../types';

interface AddressChipsProps {
  addresses: SavedAddress[];
  /** Id of the chip shown as selected. */
  selectedId?: string | null;
  onPick: (address: SavedAddress) => void;
  /** Chip testIDs are `${testIDPrefix}-${address.id}`. */
  testIDPrefix: string;
  /** What each chip shows after the label: the postcode or the street address. */
  detail?: 'postcode' | 'address';
  style?: StyleProp<ViewStyle>;
}

/** One-tap picker for the customer's saved addresses. Renders nothing when there are none. */
export function AddressChips({ addresses, selectedId, onPick, testIDPrefix, detail = 'address', style }: AddressChipsProps) {
  if (addresses.length === 0) return null;
  return (
    <View style={[styles.row, style]} accessibilityRole="radiogroup" accessibilityLabel="Saved addresses">
      {addresses.map((a) => {
        const on = a.id === selectedId;
        const extra = detail === 'postcode' ? a.postcode : a.address;
        return (
          <Pressable
            key={a.id}
            onPress={() => onPick(a)}
            style={({ hovered }: any) => [styles.chip, hovered && styles.chipHover, on && styles.chipOn]}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${a.label}${extra ? `, ${extra}` : ''}`}
            testID={`${testIDPrefix}-${a.id}`}
          >
            <MapPin size={13} color={on ? '#FFFFFF' : theme.colors.primary} />
            <Text style={[styles.label, on && styles.textOn]} numberOfLines={1}>{a.label}</Text>
            {extra ? <Text style={[styles.extra, on && styles.textOn]} numberOfLines={1}>{extra}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%',
    paddingHorizontal: 12, height: 34, borderRadius: 17,
    borderWidth: 1, borderColor: theme.colors.border.light, backgroundColor: theme.colors.surface,
  },
  chipHover: { borderColor: theme.colors.primary },
  chipOn: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  label: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.text.primary },
  extra: { flexShrink: 1, fontSize: theme.fontSize.sm, color: theme.colors.text.secondary },
  textOn: { color: '#FFFFFF' },
});
