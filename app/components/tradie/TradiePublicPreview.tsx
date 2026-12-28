import React, { useEffect, useState } from 'react';
import { View, Text, Modal, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { X, Star, DollarSign, Clock, FileText, Eye } from 'lucide-react-native';
import { theme } from '../../theme/theme';
import { formatCurrency } from '../../utils/helpers';
import { ReliabilityBadges } from '../UI/ReliabilityBadges';
import { ReviewsList } from '../UI/ReviewsList';
import { ReliabilityBadge } from '../../services/reliabilityService';
import { Review, ReviewSummary } from '../../services/reviewsService';
import { db, collection, query, where, orderBy, limit, getDocs } from '../../services/firebase';

interface TradiePublicPreviewProps {
  visible: boolean;
  onClose: () => void;
  tradieId: string;
  /** The name customers see: business name, else first + last name (as the quote functions set it). */
  displayName: string;
  rating: number;
  badges: ReliabilityBadge[];
  reviews: Review[];
  reviewSummary: ReviewSummary;
  reviewsLoading: boolean;
}

interface LatestQuote {
  totalPrice: number;
  materialsCost: number;
  laborCost: number;
  timelineDays: number;
  notes: string;
}

/**
 * "Preview as customers see it": the quote card a customer gets on their job
 * page (built from the tradie's latest real quote), plus the tradie's badges
 * and reviews.
 */
export function TradiePublicPreview({
  visible, onClose, tradieId, displayName, rating, badges, reviews, reviewSummary, reviewsLoading,
}: TradiePublicPreviewProps) {
  const [quote, setQuote] = useState<LatestQuote | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible || !tradieId) return;
    let active = true;
    setLoading(true);
    getDocs(query(collection(db, 'quotes'), where('tradieId', '==', tradieId), orderBy('createdAt', 'desc'), limit(15)))
      .then((snap) => {
        if (!active) return;
        const row = snap.docs.map((d) => d.data() as any).find((d) => Number(d.totalPrice) > 0 && d.status !== 'unlocked');
        setQuote(
          row
            ? {
                totalPrice: Number(row.totalPrice) || 0,
                materialsCost: Number(row.materialsCost) || 0,
                laborCost: Number(row.laborCost) || 0,
                timelineDays: Number(row.timelineDays) || 0,
                notes: row.notes || '',
              }
            : null
        );
      })
      .catch((e) => console.error('Error loading latest quote:', e))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [visible, tradieId]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}} testID="modal-profile-preview">
          <View style={styles.header}>
            <View style={styles.headerIcon}><Eye size={18} color={theme.colors.secondary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>How customers see you</Text>
              <Text style={styles.subtitle}>This is what a customer gets when you quote on their job.</Text>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close preview" testID="btn-close-preview" hitSlop={8}>
              <X size={20} color={theme.colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <Text style={styles.sectionLabel}>Your quote card</Text>
            {/* Mirrors the quote card on the customer's job page. */}
            <View style={styles.quoteCard}>
              <View style={styles.quoteHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tradieName}>{displayName}</Text>
                  {rating > 0 ? (
                    <View style={styles.ratingRow}>
                      <Star size={13} color="#fbbf24" fill="#fbbf24" />
                      <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
                    </View>
                  ) : null}
                </View>
                {quote ? <Text style={styles.price}>{formatCurrency(quote.totalPrice)}</Text> : null}
              </View>
              {loading ? (
                <ActivityIndicator size="small" color={theme.colors.primary} style={{ alignSelf: 'flex-start' }} />
              ) : quote ? (
                <>
                  <View style={styles.breakdownRow}>
                    <View style={styles.breakItem}>
                      <DollarSign size={14} color={theme.colors.text.tertiary} />
                      <Text style={styles.breakText}>
                        Materials {formatCurrency(quote.materialsCost, 'AUD', 0)} · Labour {formatCurrency(quote.laborCost, 'AUD', 0)}
                      </Text>
                    </View>
                    {quote.timelineDays > 0 ? (
                      <View style={styles.breakItem}>
                        <Clock size={14} color={theme.colors.text.tertiary} />
                        <Text style={styles.breakText}>{quote.timelineDays} day{quote.timelineDays > 1 ? 's' : ''}</Text>
                      </View>
                    ) : null}
                  </View>
                  {quote.notes ? (
                    <View style={styles.notesRow}>
                      <FileText size={14} color={theme.colors.text.tertiary} />
                      <Text style={styles.notesText}>{quote.notes}</Text>
                    </View>
                  ) : null}
                </>
              ) : (
                <Text style={styles.hint}>Your price, breakdown, timeline and notes appear here on each quote.</Text>
              )}
            </View>
            {quote ? <Text style={styles.hint}>Shown with the figures from your latest quote.</Text> : null}

            {badges.length > 0 ? (
              <>
                <Text style={styles.sectionLabel}>Your badges</Text>
                <ReliabilityBadges badges={badges} />
              </>
            ) : null}

            <Text style={styles.sectionLabel}>Your reviews</Text>
            <ReviewsList
              reviews={reviews}
              summary={reviewSummary}
              loading={reviewsLoading}
              headlineAverage={reviewSummary.total > 0 ? reviewSummary.average : rating}
              headlineTotal={reviewSummary.total}
            />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  sheet: {
    backgroundColor: theme.colors.background,
    borderRadius: 18,
    width: '100%',
    maxWidth: 560,
    maxHeight: '92%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 18,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  headerIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: theme.colors.secondary + '1A', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', color: theme.colors.text.primary },
  subtitle: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, marginTop: 2 },
  body: { padding: 18, gap: 10 },
  sectionLabel: {
    marginTop: 8,
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: theme.colors.text.tertiary,
  },
  hint: { fontSize: theme.fontSize.sm, color: theme.colors.text.tertiary },
  // Same look as the customer's quote card (RequestDetailScreen).
  quoteCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
    padding: 14,
    gap: 10,
  },
  quoteHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tradieName: { fontSize: 16, fontWeight: '600', color: theme.colors.text.primary },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  ratingText: { fontSize: 13, color: theme.colors.text.secondary },
  price: { fontSize: 20, fontWeight: '700', color: theme.colors.primary },
  breakdownRow: { gap: 6 },
  breakItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  breakText: { fontSize: 13, color: theme.colors.text.secondary },
  notesRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  notesText: { flex: 1, fontSize: 13, color: theme.colors.text.secondary, lineHeight: 18 },
});
