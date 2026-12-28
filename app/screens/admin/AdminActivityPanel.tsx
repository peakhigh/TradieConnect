import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { theme } from '../../theme/theme';
import { Card } from '../../components/layout';
import { ActivityListItem } from '../../components/admin/ActivityListItem';
import { ListFooter } from '../../components/admin/ListFooter';
import { listActivity } from '../../services/adminService';
import type { AdminActivityItem } from '../../types';

interface AdminActivityPanelProps {
  reloadKey: number;
  /** Items per page. */
  pageSize?: number;
  /** Preview mode (overview): one page, no "show more". */
  preview?: boolean;
}

/** Platform activity, newest first: jobs, unlocks, quotes, hires, completions, payments. */
export default function AdminActivityPanel({ reloadKey, pageSize = 30, preview }: AdminActivityPanelProps) {
  const [items, setItems] = useState<AdminActivityItem[]>([]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const loadFirst = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const page = await listActivity({ limit: pageSize });
      if (id !== requestId.current) return;
      setItems(page.items);
      setNextBefore(page.nextBefore);
    } catch (e: any) {
      if (id !== requestId.current) return;
      setItems([]);
      setNextBefore(null);
      setError(e?.message || 'Could not load activity');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [pageSize]);

  useEffect(() => { loadFirst(); }, [loadFirst, reloadKey]);

  const loadMore = async () => {
    if (nextBefore == null || loadingMore) return;
    const id = requestId.current;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await listActivity({ before: nextBefore, limit: pageSize });
      if (id !== requestId.current) return;
      setItems((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        return [...prev, ...page.items.filter((i) => !seen.has(i.id))];
      });
      setNextBefore(page.nextBefore);
    } catch (e: any) {
      if (id === requestId.current) setError(e?.message || 'Could not load more activity');
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <View style={preview ? undefined : styles.feed}>
      <Card padding={preview ? 16 : 20}>
        {loading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
        ) : items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{error ? 'Something went wrong' : 'No activity yet'}</Text>
            <Text style={styles.emptyText}>{error || 'Jobs, quotes and payments show up here as they happen.'}</Text>
          </View>
        ) : (
          items.map((item, i) => (
            <ActivityListItem key={item.id} item={item} connector={i < items.length - 1} />
          ))
        )}
      </Card>
      {!preview && !loading ? (
        <ListFooter
          hasMore={nextBefore != null}
          loadingMore={loadingMore}
          onMore={loadMore}
          moreLabel="Show older"
          endText={items.length > 0 ? 'That is everything.' : undefined}
          error={items.length > 0 ? error : null}
          testID="btn-admin-activity-more"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // A readable line length on wide screens: the amount stays near its text.
  feed: { maxWidth: 880, width: '100%' },
  loader: { paddingVertical: 40 },
  empty: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.text.primary, marginBottom: 4 },
  emptyText: { fontSize: 14, color: theme.colors.text.secondary, textAlign: 'center' },
});
