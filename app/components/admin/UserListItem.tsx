import React from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { ShieldOff, ShieldCheck, Receipt, Phone } from 'lucide-react-native';
import { theme } from '../../theme/theme';
import { Badge } from '../layout';
import { formatCurrency } from '../../utils/helpers';
import type { AdminUserRow } from '../../types';
import { phoneLabel, shortDate, userTypeTone } from './format';

interface UserListItemProps {
  user: AdminUserRow;
  /** Table-style single row (desktop) instead of a stacked card (phone). */
  wide: boolean;
  busy?: boolean;
  /** Hidden for admins (they can't be suspended from here). */
  onToggleStatus?: (user: AdminUserRow) => void;
  /** Opens this user's wallet transactions (tradies). */
  onShowTransactions?: (user: AdminUserRow) => void;
}

export function UserListItem({ user, wide, busy, onToggleStatus, onShowTransactions }: UserListItemProps) {
  const suspended = user.status === 'suspended';
  const pendingTradie = user.userType === 'tradie' && user.isApproved === false;

  const badges = (
    <View style={styles.badges}>
      <Badge label={user.userType} tone={userTypeTone(user.userType)} />
      {suspended ? <Badge label="Suspended" tone="danger" dot /> : null}
      {pendingTradie ? <Badge label="Awaiting approval" tone="warning" /> : null}
    </View>
  );

  const actions = (
    <View style={styles.actions}>
      {user.userType === 'tradie' && onShowTransactions ? (
        <Pressable
          testID={`btn-user-txns-${user.id}`}
          accessibilityRole="button"
          accessibilityLabel={`Transactions for ${user.name}`}
          onPress={() => onShowTransactions(user)}
          style={({ hovered }: any) => [styles.pill, styles.neutralPill, hovered && styles.pillHover]}
        >
          <Receipt size={14} color={theme.colors.text.secondary} />
          <Text style={[styles.pillText, { color: theme.colors.text.secondary }]}>Wallet</Text>
        </Pressable>
      ) : null}
      {user.userType !== 'admin' && onToggleStatus ? (
        busy ? (
          <ActivityIndicator size="small" color={theme.colors.primary} style={styles.busy} />
        ) : (
          <Pressable
            testID={`btn-${suspended ? 'reactivate' : 'suspend'}-${user.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${suspended ? 'Reactivate' : 'Suspend'} ${user.name}`}
            onPress={() => onToggleStatus(user)}
            style={({ hovered }: any) => [
              styles.pill,
              suspended ? styles.activatePill : styles.suspendPill,
              hovered && styles.pillHover,
            ]}
          >
            {suspended ? (
              <ShieldCheck size={14} color={theme.colors.success} />
            ) : (
              <ShieldOff size={14} color={theme.colors.error} />
            )}
            <Text style={[styles.pillText, { color: suspended ? theme.colors.success : theme.colors.error }]}>
              {suspended ? 'Reactivate' : 'Suspend'}
            </Text>
          </Pressable>
        )
      ) : null}
    </View>
  );

  const wallet = user.userType === 'tradie' && user.walletBalance != null ? formatCurrency(user.walletBalance) : '—';

  if (wide) {
    return (
      <View style={styles.wideRow} testID={`admin-user-${user.id}`}>
        <View style={styles.colName}>
          <Text style={styles.name} numberOfLines={1}>{user.name}</Text>
          {user.businessName && user.businessName !== user.name ? (
            <Text style={styles.sub} numberOfLines={1}>{user.businessName}</Text>
          ) : null}
        </View>
        <View style={styles.colBadges}>{badges}</View>
        <Text style={[styles.cell, styles.colPhone]} numberOfLines={1}>{phoneLabel(user.phoneNumber)}</Text>
        <Text style={[styles.cell, styles.colWallet]} numberOfLines={1}>{wallet}</Text>
        <Text style={[styles.cell, styles.colJoined]} numberOfLines={1}>{shortDate(user.createdAt)}</Text>
        <View style={styles.colActions}>{actions}</View>
      </View>
    );
  }

  return (
    <View style={styles.card} testID={`admin-user-${user.id}`}>
      <View style={styles.cardTop}>
        <View style={styles.cardText}>
          <Text style={styles.name} numberOfLines={1}>{user.name}</Text>
          {user.businessName && user.businessName !== user.name ? (
            <Text style={styles.sub} numberOfLines={1}>{user.businessName}</Text>
          ) : null}
        </View>
        {badges}
      </View>
      <View style={styles.metaRow}>
        <Phone size={13} color={theme.colors.text.tertiary} />
        <Text style={styles.meta}>{phoneLabel(user.phoneNumber)}</Text>
        {user.userType === 'tradie' ? <Text style={styles.meta}>· Wallet {wallet}</Text> : null}
        <Text style={styles.meta}>· Joined {shortDate(user.createdAt)}</Text>
      </View>
      {actions}
    </View>
  );
}

/** Column headings matching the wide rows. */
export function UserListHeader() {
  return (
    <View style={styles.headRow}>
      <Text style={[styles.head, styles.colName]}>Name</Text>
      <Text style={[styles.head, styles.colBadges]}>Role</Text>
      <Text style={[styles.head, styles.colPhone]}>Phone</Text>
      <Text style={[styles.head, styles.colWallet]}>Wallet</Text>
      <Text style={[styles.head, styles.colJoined]}>Joined</Text>
      <View style={styles.colActions} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Wide (table) layout
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 12,
  },
  head: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  wideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border.light,
  },
  colName: { flex: 2.2, minWidth: 0 },
  colBadges: { flex: 2 },
  colPhone: { flex: 1.5 },
  colWallet: { flex: 1, textAlign: 'right' },
  colJoined: { flex: 1.2 },
  colActions: { flex: 2, alignItems: 'flex-end' },
  cell: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.text.secondary,
  },
  // Phone (card) layout
  card: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border.light,
    gap: 8,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardText: { flex: 1, minWidth: 0 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  meta: {
    fontSize: 13,
    color: theme.colors.text.secondary,
  },
  // Shared
  name: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  sub: {
    fontSize: 12,
    color: theme.colors.text.tertiary,
    marginTop: 1,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  busy: { paddingHorizontal: 24, paddingVertical: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: theme.colors.surface,
  },
  pillHover: { backgroundColor: theme.colors.surfaceSecondary },
  neutralPill: { borderColor: theme.colors.border.light },
  activatePill: { borderColor: theme.colors.success },
  suspendPill: { borderColor: theme.colors.error },
  pillText: { fontSize: 13, fontWeight: '600' },
});
