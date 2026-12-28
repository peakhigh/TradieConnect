import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Pressable, ScrollView } from 'react-native';
import { Page, PageHeader, Grid, Card, Badge, StatTile, statusTone } from '../../components/layout';
import { EmptyState } from '../../components/UI/EmptyState';
import { SimpleButton as Button } from '../../components/UI/SimpleButton';
import { useAuth } from '../../context/AuthContext';
import { useFetchDocs } from '../../hooks/useFetchDocs';
import { theme } from '../../theme/theme';
import { useResponsive } from '../../hooks/useResponsive';
import { Calendar, DollarSign, Star, MapPin, CheckCircle2, Pencil, ChevronRight } from 'lucide-react-native';
import { useScreenNavigation } from '../../navigation/NavigationContext';
import { CompleteJobModal } from '../../components/customer/CompleteJobModal';
import { canEditReview } from '../../services/reviewsService';
import { formatCurrency, formatCompactCurrency, timestampToReadable } from '../../utils/helpers';

interface ServiceRequestDoc {
  id: string;
  customerId: string;
  trades?: string[];
  tradeType?: string;
  postcode?: string;
  suburb?: string;
  status: string;
  rating?: number;
  review?: string;
  reviewEditedAt?: any;
  finalPrice?: number;
  createdAt: any;
  completedAt?: any;
}

const PAGE_SIZE = 30;

type StatusFilter = 'all' | 'completed' | 'cancelled';
const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const tradesOf = (r: ServiceRequestDoc): string[] =>
  r.trades && r.trades.length ? r.trades : r.tradeType ? [r.tradeType] : [];

export default function CustomerHistoryScreen() {
  const { user } = useAuth();
  const { isPhone } = useResponsive();
  const navigation = useScreenNavigation();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [trade, setTrade] = useState<string | null>(null);
  const [requests, setRequests] = useState<ServiceRequestDoc[]>([]);
  const [editing, setEditing] = useState<ServiceRequestDoc | null>(null);

  const { documents: pageDocs, loading, totalCount } = useFetchDocs<ServiceRequestDoc>({
    collectionName: 'serviceRequests',
    wheres: [
      ['customerId', '==', user?.id || ''],
      status === 'all' ? ['status', 'in', ['completed', 'cancelled']] : ['status', '==', status],
    ],
    orderBys: [['createdAt', 'desc']],
    limitCount: PAGE_SIZE,
    subscribe: false,
    page,
  });

  // useFetchDocs returns one page at a time (cursor-based); keep earlier pages.
  useEffect(() => {
    if (loading) return;
    setRequests((prev) => {
      const base = page === 1 ? [] : prev;
      const seen = new Set(base.map((r) => r.id));
      return [...base, ...pageDocs.filter((r) => !seen.has(r.id))];
    });
  }, [pageDocs, loading, page]);

  const hasMore = requests.length < totalCount;

  const completed = requests.filter((r) => r.status === 'completed');
  const spent = completed.reduce((sum, r) => sum + (r.finalPrice || 0), 0);

  // Trade filter works on the jobs loaded so far ("Show more" loads older ones).
  const tradeOptions = useMemo(() => {
    const seen = new Map<string, number>();
    requests.forEach((r) => tradesOf(r).forEach((t) => seen.set(t, (seen.get(t) || 0) + 1)));
    const list = [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
    // Keep the chosen trade offered even if the current status has none of it.
    return trade && !list.includes(trade) ? [...list, trade] : list;
  }, [requests, trade]);
  const shown = trade ? requests.filter((r) => tradesOf(r).includes(trade)) : requests;
  const filtered = status !== 'all' || !!trade;

  const pickStatus = (next: StatusFilter) => {
    if (next === status) return;
    setStatus(next);
    setPage(1);
  };
  const openJob = (id: string) => navigation.navigate('RequestDetail', { requestId: id });

  return (
    <Page>
      <PageHeader title="History" subtitle="Your completed and cancelled jobs." />

      {requests.length > 0 && !filtered ? (
        <Grid columns={{ phone: 3 }} gap={10} style={styles.stats}>
          <StatTile label={hasMore ? 'Jobs shown' : 'Jobs'} value={requests.length} icon={isPhone ? undefined : Calendar} tone="neutral" />
          <StatTile label="Completed" value={completed.length} icon={isPhone ? undefined : CheckCircle2} tone="success" />
          <StatTile label="Spent" value={formatCompactCurrency(spent)} icon={isPhone ? undefined : DollarSign} tone="brand" />
        </Grid>
      ) : null}

      {requests.length > 0 || filtered ? (
        <View style={styles.filters}>
          <View style={styles.segment} accessibilityRole="tablist">
            {STATUS_FILTERS.map((f) => {
              const on = f.key === status;
              return (
                <Pressable
                  key={f.key}
                  onPress={() => pickStatus(f.key)}
                  style={[styles.segmentItem, on && styles.segmentItemOn]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  testID={`chip-history-status-${f.key}`}
                >
                  <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{f.label}</Text>
                </Pressable>
              );
            })}
          </View>
          {tradeOptions.length > 1 || trade ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tradeChips} style={styles.tradeScroll}>
              {[null, ...tradeOptions].map((t) => {
                const on = t === trade;
                return (
                  <Pressable
                    key={t || 'all'}
                    onPress={() => setTrade(t)}
                    style={[styles.tradeChip, on && styles.tradeChipOn]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    testID={`chip-history-trade-${t ? slug(t) : 'all'}`}
                  >
                    <Text style={[styles.tradeChipText, on && styles.tradeChipTextOn]}>{t || 'All trades'}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
      ) : null}

      {loading && requests.length === 0 ? (
        <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
      ) : shown.length === 0 ? (
        filtered ? (
          <EmptyState title="Nothing matches" message="No jobs match these filters. Try another status or trade." />
        ) : (
          <EmptyState title="No history yet" message="Completed and cancelled jobs will appear here." />
        )
      ) : (
        <Grid columns={{ phone: 1, tablet: 2, wide: 3 }} gap={12}>
          {shown.map((request) => {
            const tradeDisplay = request.trades?.join(', ') || request.tradeType || 'Service';
            const locationDisplay = request.postcode || request.suburb || '';
            const isDone = request.status === 'completed';
            return (
              <Card key={request.id} style={styles.card} padding={0}>
                {/* The summary opens the job (and from there its chat); the review
                    box below keeps its own button, so the card itself isn't pressable. */}
                <Pressable
                  onPress={() => openJob(request.id)}
                  style={({ hovered, pressed }: any) => [styles.cardMain, hovered && styles.cardMainHover, pressed && styles.cardMainPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${tradeDisplay} job`}
                  testID={`card-history-${request.id}`}
                >
                <View style={styles.cardHeader}>
                  <Text style={styles.tradeType} numberOfLines={1}>{tradeDisplay}</Text>
                  <Badge label={isDone ? 'Completed' : 'Cancelled'} tone={statusTone(request.status)} />
                  <ChevronRight size={18} color={theme.colors.text.tertiary} />
                </View>
                <View style={styles.cardBody}>
                  {locationDisplay ? (
                    <View style={styles.metaItem}>
                      <MapPin size={14} color={theme.colors.text.tertiary} />
                      <Text style={styles.metaText}>{locationDisplay}</Text>
                    </View>
                  ) : null}
                  <View style={styles.metaItem}>
                    <Calendar size={14} color={theme.colors.text.tertiary} />
                    <Text style={styles.metaText}>{timestampToReadable(request.createdAt)}</Text>
                  </View>
                </View>
                {isDone && (request.finalPrice != null || request.rating != null) ? (
                  <View style={styles.footer}>
                    {request.finalPrice != null ? <Text style={styles.price}>{formatCurrency(request.finalPrice)}</Text> : <View />}
                    {request.rating != null ? (
                      <View style={styles.metaItem}>
                        <Star size={15} color={theme.colors.accent} fill={theme.colors.accent} />
                        <Text style={styles.rating}>{request.rating}/5</Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
                </Pressable>
                {isDone && request.rating != null ? (
                  <View style={styles.reviewBox}>
                    {request.review ? (
                      <Text style={styles.reviewText} numberOfLines={4}>“{request.review}”</Text>
                    ) : (
                      <Text style={styles.reviewEmpty}>No written review.</Text>
                    )}
                    <View style={styles.reviewFooter}>
                      <Text style={styles.reviewMeta}>{request.reviewEditedAt ? 'Edited' : 'Your review'}</Text>
                      {canEditReview(request.completedAt) ? (
                        <Button
                          title="Edit review"
                          leftIcon={<Pencil size={14} color={theme.colors.primary} />}
                          variant="ghost"
                          size="small"
                          onPress={() => setEditing(request)}
                          testID={`btn-edit-review-${request.id}`}
                        />
                      ) : null}
                    </View>
                  </View>
                ) : null}
              </Card>
            );
          })}
        </Grid>
      )}

      {hasMore && requests.length > 0 ? (
        <View style={styles.loadMore}>
          <Button
            title={loading ? 'Loading…' : `Show more (${totalCount - requests.length} left)`}
            onPress={() => setPage((p) => p + 1)}
            variant="outline"
            disabled={loading}
          />
        </View>
      ) : null}
      <CompleteJobModal
        mode="edit"
        visible={!!editing}
        onClose={() => setEditing(null)}
        serviceRequestId={editing?.id || ''}
        tradeLabel={editing?.trades?.join(', ') || editing?.tradeType}
        initialRating={editing?.rating || 0}
        initialReview={editing?.review || ''}
        onCompleted={({ rating, review }) => {
          const id = editing?.id;
          // History is a one-off read, so patch the edited card in place.
          setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, rating, review, reviewEditedAt: new Date() } : r)));
        }}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  stats: { marginBottom: 20 },
  loader: { marginTop: 32 },
  loadMore: { alignItems: 'center', marginTop: 20 },
  card: { height: '100%', overflow: 'hidden' },
  cardMain: { padding: 20, paddingBottom: 16 },
  cardMainHover: { backgroundColor: theme.colors.surfaceSecondary },
  cardMainPressed: { opacity: 0.9 },
  filters: { gap: 10, marginBottom: 16 },
  segment: {
    flexDirection: 'row', alignSelf: 'flex-start', padding: 3, borderRadius: 10,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  segmentItem: { paddingHorizontal: 14, height: 32, borderRadius: 8, justifyContent: 'center' },
  segmentItemOn: { backgroundColor: theme.colors.surface, shadowColor: '#0F172A', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segmentText: { fontSize: theme.fontSize.sm, fontWeight: '600', color: theme.colors.text.secondary },
  segmentTextOn: { color: theme.colors.text.primary },
  tradeScroll: { flexGrow: 0 },
  tradeChips: { gap: 8, paddingRight: 8 },
  tradeChip: {
    paddingHorizontal: 12, height: 32, borderRadius: 16, justifyContent: 'center',
    borderWidth: 1, borderColor: theme.colors.border.light, backgroundColor: theme.colors.surface,
  },
  tradeChipOn: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  tradeChipText: { fontSize: theme.fontSize.sm, fontWeight: '600', color: theme.colors.text.secondary },
  tradeChipTextOn: { color: '#FFFFFF' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  tradeType: { flex: 1, minWidth: 0, fontSize: theme.fontSize.lg, fontWeight: '700', color: theme.colors.text.primary },
  cardBody: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 8 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary },
  footer: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border.light,
  },
  price: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text.primary },
  rating: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.text.primary },
  reviewBox: { marginHorizontal: 20, marginBottom: 20, padding: 12, borderRadius: 10, backgroundColor: theme.colors.surfaceSecondary },
  reviewText: { fontSize: theme.fontSize.sm, lineHeight: 20, color: theme.colors.text.primary, fontStyle: 'italic' },
  reviewEmpty: { fontSize: theme.fontSize.sm, color: theme.colors.text.tertiary },
  reviewFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  reviewMeta: { fontSize: theme.fontSize.xs, color: theme.colors.text.tertiary },
});
