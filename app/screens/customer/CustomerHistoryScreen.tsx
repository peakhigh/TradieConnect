import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Page, PageHeader, Grid, Card, Badge, StatTile, statusTone } from '../../components/layout';
import { EmptyState } from '../../components/UI/EmptyState';
import { SimpleButton as Button } from '../../components/UI/SimpleButton';
import { useAuth } from '../../context/AuthContext';
import { useFetchDocs } from '../../hooks/useFetchDocs';
import { theme } from '../../theme/theme';
import { useResponsive } from '../../hooks/useResponsive';
import { Calendar, DollarSign, Star, MapPin, CheckCircle2, Pencil } from 'lucide-react-native';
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

export default function CustomerHistoryScreen() {
  const { user } = useAuth();
  const { isPhone } = useResponsive();
  const [page, setPage] = useState(1);
  const [requests, setRequests] = useState<ServiceRequestDoc[]>([]);
  const [editing, setEditing] = useState<ServiceRequestDoc | null>(null);

  const { documents: pageDocs, loading, totalCount } = useFetchDocs<ServiceRequestDoc>({
    collectionName: 'serviceRequests',
    wheres: [
      ['customerId', '==', user?.id || ''],
      ['status', 'in', ['completed', 'cancelled']],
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

  return (
    <Page>
      <PageHeader title="History" subtitle="Your completed and cancelled jobs." />

      {requests.length > 0 ? (
        <Grid columns={{ phone: 3 }} gap={10} style={styles.stats}>
          <StatTile label={hasMore ? 'Jobs shown' : 'Jobs'} value={requests.length} icon={isPhone ? undefined : Calendar} tone="neutral" />
          <StatTile label="Completed" value={completed.length} icon={isPhone ? undefined : CheckCircle2} tone="success" />
          <StatTile label="Spent" value={formatCompactCurrency(spent)} icon={isPhone ? undefined : DollarSign} tone="brand" />
        </Grid>
      ) : null}

      {loading && requests.length === 0 ? (
        <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
      ) : requests.length === 0 ? (
        <EmptyState title="No history yet" message="Completed and cancelled jobs will appear here." />
      ) : (
        <Grid columns={{ phone: 1, tablet: 2, wide: 3 }} gap={12}>
          {requests.map((request) => {
            const tradeDisplay = request.trades?.join(', ') || request.tradeType || 'Service';
            const locationDisplay = request.postcode || request.suburb || '';
            const isDone = request.status === 'completed';
            return (
              <Card key={request.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.tradeType} numberOfLines={1}>{tradeDisplay}</Text>
                  <Badge label={isDone ? 'Completed' : 'Cancelled'} tone={statusTone(request.status)} />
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
  card: { height: '100%' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  tradeType: { flexShrink: 1, fontSize: theme.fontSize.lg, fontWeight: '700', color: theme.colors.text.primary },
  cardBody: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 8 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary },
  footer: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border.light,
  },
  price: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text.primary },
  rating: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.text.primary },
  reviewBox: { marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: theme.colors.surfaceSecondary },
  reviewText: { fontSize: theme.fontSize.sm, lineHeight: 20, color: theme.colors.text.primary, fontStyle: 'italic' },
  reviewEmpty: { fontSize: theme.fontSize.sm, color: theme.colors.text.tertiary },
  reviewFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  reviewMeta: { fontSize: theme.fontSize.xs, color: theme.colors.text.tertiary },
});
