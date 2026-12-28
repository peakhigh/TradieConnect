import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../../theme/theme';
import { Badge } from '../layout';
import { formatCurrency } from '../../utils/helpers';
import type { AdminTransactionRow } from '../../types';
import { TXN_LABELS, txnTone, whenLabel } from './format';

interface TransactionListItemProps {
  txn: AdminTransactionRow;
  /** Table-style row (desktop) instead of a stacked row (phone). */
  wide: boolean;
}

export function TransactionListItem({ txn, wide }: TransactionListItemProps) {
  const credit = txn.amount >= 0;
  const amount = (
    <Text style={[styles.amount, { color: credit ? theme.colors.success : theme.colors.text.primary }]} numberOfLines={1}>
      {credit ? '+' : ''}{formatCurrency(txn.amount)}
    </Text>
  );
  const badge = <Badge label={TXN_LABELS[txn.type] || txn.type} tone={txnTone(txn.type)} />;

  if (wide) {
    return (
      <View style={styles.wideRow} testID={`admin-txn-${txn.id}`}>
        <Text style={[styles.cell, styles.colWhen]} numberOfLines={1}>{whenLabel(txn.createdAt)}</Text>
        <View style={styles.colType}>{badge}</View>
        <View style={styles.colUser}>
          <Text style={styles.user} numberOfLines={1}>{txn.userName}</Text>
          {txn.userType ? <Text style={styles.sub}>{txn.userType}</Text> : null}
        </View>
        <Text style={[styles.cell, styles.colDesc]} numberOfLines={1}>{txn.description}</Text>
        <View style={styles.colAmount}>{amount}</View>
      </View>
    );
  }

  return (
    <View style={styles.row} testID={`admin-txn-${txn.id}`}>
      <View style={styles.rowMain}>
        <View style={styles.rowTop}>
          {badge}
          <Text style={styles.when}>{whenLabel(txn.createdAt)}</Text>
        </View>
        <Text style={styles.user} numberOfLines={1}>{txn.userName}</Text>
        {txn.description ? <Text style={styles.desc} numberOfLines={2}>{txn.description}</Text> : null}
      </View>
      {amount}
    </View>
  );
}

export function TransactionListHeader() {
  return (
    <View style={styles.headRow}>
      <Text style={[styles.head, styles.colWhen]}>When</Text>
      <Text style={[styles.head, styles.colType]}>Type</Text>
      <Text style={[styles.head, styles.colUser]}>User</Text>
      <Text style={[styles.head, styles.colDesc]}>Description</Text>
      <Text style={[styles.head, styles.colAmount, { textAlign: 'right' }]}>Amount</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 8,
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
  colWhen: { flex: 1.1 },
  colType: { flex: 1.2 },
  colUser: { flex: 1.8, minWidth: 0 },
  colDesc: { flex: 3, minWidth: 0 },
  colAmount: { flex: 1.1, alignItems: 'flex-end' },
  cell: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border.light,
  },
  rowMain: { flex: 1, minWidth: 0, gap: 4 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  when: { fontSize: 12, color: theme.colors.text.tertiary },
  user: { fontSize: 15, fontWeight: '600', color: theme.colors.text.primary },
  sub: { fontSize: 12, color: theme.colors.text.tertiary, textTransform: 'capitalize' },
  desc: { fontSize: 13, color: theme.colors.text.secondary },
  amount: { fontSize: 15, fontWeight: '700' },
});
