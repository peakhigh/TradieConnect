import React, { useSyncExternalStore } from 'react';
import { View, Text, Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { AlertTriangle, X } from 'lucide-react-native';
import { theme } from '../../theme/theme';
import { appConfig } from '../../config/appConfig';
import { formatCurrency } from '../../utils/helpers';

/** One unlock costs this much; below it the tradie can't unlock a job. */
export const UNLOCK_FEE = appConfig.pricing.unlockCost ?? 0.5;

// Dismissal is shared by every banner (dashboard + job finder) and lasts until
// the balance changes or the app reloads, so one tap hides it everywhere.
let dismissedAtBalance: number | null = null;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getDismissed = () => dismissedAtBalance;

interface LowBalanceBannerProps {
  balance: number | undefined;
  onRecharge: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Warning shown while the wallet holds less than one unlock fee. */
export function LowBalanceBanner({ balance, onRecharge, style }: LowBalanceBannerProps) {
  const dismissed = useSyncExternalStore(subscribe, getDismissed, getDismissed);
  const value = Number(balance || 0);
  if (value >= UNLOCK_FEE || dismissed === value) return null;

  const dismiss = () => {
    dismissedAtBalance = value;
    listeners.forEach((l) => l());
  };

  return (
    <View style={[styles.banner, style]} testID="banner-low-balance" accessibilityRole="alert">
      <View style={styles.icon}>
        <AlertTriangle size={18} color="#B45309" />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>Your wallet is low ({formatCurrency(value)})</Text>
        <Text style={styles.body}>
          Unlocking a job costs {formatCurrency(UNLOCK_FEE)}. Top up to keep quoting.
        </Text>
      </View>
      <Pressable
        testID="btn-low-balance-recharge"
        accessibilityRole="button"
        onPress={onRecharge}
        style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
      >
        <Text style={styles.ctaText}>Recharge</Text>
      </Pressable>
      <Pressable
        testID="btn-low-balance-dismiss"
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={dismiss}
        hitSlop={8}
        style={styles.close}
      >
        <X size={16} color="#92400E" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    padding: 14,
    paddingRight: 44,
    borderRadius: 14,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, minWidth: 180 },
  title: { fontSize: theme.fontSize.md, fontWeight: '700', color: '#92400E' },
  body: { fontSize: theme.fontSize.sm, color: '#92400E', marginTop: 2 },
  cta: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#B45309',
  },
  pressed: { opacity: 0.85 },
  ctaText: { color: '#FFFFFF', fontWeight: '700', fontSize: theme.fontSize.sm },
  close: { position: 'absolute', top: 10, right: 10, padding: 4 },
});
