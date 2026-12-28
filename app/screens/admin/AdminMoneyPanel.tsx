import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { X } from 'lucide-react-native';
import { theme } from '../../theme/theme';
import { Card, toneColors } from '../../components/layout';
import { useResponsive } from '../../hooks/useResponsive';
import { FilterChips, ChipOption } from '../../components/admin/FilterChips';
import { TransactionListItem, TransactionListHeader } from '../../components/admin/TransactionListItem';
import { ListFooter } from '../../components/admin/ListFooter';
import { listTransactions } from '../../services/adminService';
import type { AdminTransactionRow, AdminTransactionType } from '../../types';

const PAGE = 30;

const TYPE_OPTIONS: ChipOption<AdminTransactionType>[] = [
  { value: null, label: 'All' },
  { value: 'recharge', label: 'Top-ups' },
  { value: 'unlock', label: 'Unlocks' },
  { value: 'refund', label: 'Refunds' },
  { value: 'earning', label: 'Earnings' },
  { value: 'commission', label: 'Commission' },
  { value: 'bonus', label: 'Bonuses' },
];

interface AdminMoneyPanelProps {
  reloadKey: number;
  /** Limit the list to one user's wallet (set from the Users tab). */
  user: { id: string; name: string } | null;
  onClearUser: () => void;
}

/** Wallet transactions across the platform, newest first, filterable by type. */
export default function AdminMoneyPanel({ reloadKey, user, onClearUser }: AdminMoneyPanelProps) {
  const { isDesktop } = useResponsive();
  const [type, setType] = useState<AdminTransactionType | null>(null);
  const [rows, setRows] = useState<AdminTransactionRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const userId = user?.id ?? null;

  const loadFirst = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const page = await listTransactions({ type, userId, limit: PAGE });
      if (id !== requestId.current) return;
      setRows(page.transactions);
      setCursor(page.nextCursor);
    } catch (e: any) {
      if (id !== requestId.current) return;
      setRows([]);
      setCursor(null);
      setError(e?.message || 'Could not load transactions');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [type, userId]);

  useEffect(() => { loadFirst(); }, [loadFirst, reloadKey]);

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    const id = requestId.current;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await listTransactions({ type, userId, cursor, limit: PAGE });
      if (id !== requestId.current) return;
      setRows((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...page.transactions.filter((r) => !seen.has(r.id))];
      });
      setCursor(page.nextCursor);
    } catch (e: any) {
      if (id === requestId.current) setError(e?.message || 'Could not load more transactions');
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <View>
      <View style={styles.controls}>
        {user ? (
          <View style={styles.userFilter}>
            <Text style={styles.userFilterText} numberOfLines={1}>Wallet of {user.name}</Text>
            <Pressable
              testID="btn-admin-txn-clear-user"
              accessibilityRole="button"
              accessibilityLabel="Show all users"
              onPress={onClearUser}
              hitSlop={8}
            >
              <X size={16} color={theme.colors.secondary} />
            </Pressable>
          </View>
        ) : null}
        <FilterChips label="Transaction type" options={TYPE_OPTIONS} value={type} onChange={setType} testIDPrefix="chip-txn-type" />
      </View>

      <Card padding={0} style={styles.listCard}>
        {isDesktop && rows.length > 0 ? <View style={styles.headPad}><TransactionListHeader /></View> : null}
        {loading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
        ) : rows.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{error ? 'Something went wrong' : 'No transactions'}</Text>
            <Text style={styles.emptyText}>
              {error || (type || user ? 'Nothing matches this filter yet.' : 'No wallet activity yet.')}
            </Text>
          </View>
        ) : (
          rows.map((t) => <TransactionListItem key={t.id} txn={t} wide={isDesktop} />)
        )}
      </Card>

      {!loading ? (
        <ListFooter
          hasMore={!!cursor}
          loadingMore={loadingMore}
          onMore={loadMore}
          endText={rows.length > 0 ? `${rows.length} transaction${rows.length === 1 ? '' : 's'}` : undefined}
          error={rows.length > 0 ? error : null}
          testID="btn-admin-txns-more"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: {
    gap: 12,
    marginBottom: 16,
  },
  userFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: toneColors.info.bg,
    borderWidth: 1,
    borderColor: theme.colors.secondary,
  },
  userFilterText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.secondary,
  },
  listCard: { overflow: 'hidden' },
  headPad: { paddingTop: 14 },
  loader: { paddingVertical: 48 },
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.text.primary, marginBottom: 4 },
  emptyText: { fontSize: 14, color: theme.colors.text.secondary, textAlign: 'center' },
});
