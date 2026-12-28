import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Animated,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { X, MapPin, Phone, Calendar, Clock, MessageCircle, FileText } from 'lucide-react-native';
import { theme } from '../../theme/theme';
import { Badge, statusTone } from '../layout';
import { ReviewStars } from '../UI/ReviewsList';
import { formatCurrency } from '../../utils/helpers';
import { TradieQuote, WonJobRequest, JobContact, stageOf, toMillis } from './useTradieJobs';

interface JobDetailsDrawerProps {
  quote: TradieQuote | null;
  request?: WonJobRequest;
  contact?: JobContact | null;
  onClose: () => void;
  onOpenChat: (quote: TradieQuote) => Promise<void> | void;
}

const fmtDate = (ts: any) => {
  const ms = toMillis(ts);
  return ms ? new Date(ms).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};

/** Right-hand drawer with one job's details and a way into its chat. */
export function JobDetailsDrawer({ quote, request, contact, onClose, onOpenChat }: JobDetailsDrawerProps) {
  const slide = useRef(new Animated.Value(480)).current;
  const [opening, setOpening] = useState(false);
  const visible = !!quote;

  useEffect(() => {
    Animated.timing(slide, { toValue: visible ? 0 : 480, duration: 260, useNativeDriver: true }).start();
  }, [visible, slide]);

  if (!quote) return null;
  const stage = stageOf(quote, request);
  const trade = request?.trades?.join(', ') || quote.trades?.join(', ') || quote.tradeType || 'Job';
  const where = [request?.suburb || quote.suburb, request?.postcode || quote.postcode].filter(Boolean).join(' ');
  const quoted = quote.totalPrice ?? quote.amount ?? 0;
  const finalPrice = request?.finalPrice ?? quoted;
  const statusLabel =
    stage === 'completed' ? (request?.status === 'cancelled' ? 'cancelled' : 'completed') : stage === 'won' ? 'in progress' : quote.status;

  const openChat = async () => {
    setOpening(true);
    try {
      await onOpenChat(quote);
    } finally {
      setOpening(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close job details" />
        <Animated.View style={[styles.drawer, { transform: [{ translateX: slide }] }]} testID={`drawer-job-${quote.id}`}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={2}>{trade}</Text>
              {where ? <Text style={styles.sub}>{where}</Text> : null}
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" testID="btn-close-job-drawer" hitSlop={8} style={styles.close}>
              <X size={20} color={theme.colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <Badge label={statusLabel} tone={statusTone(stage === 'won' ? 'accepted' : request?.status || quote.status)} dot />

            <View style={styles.priceRow}>
              <View>
                <Text style={styles.priceLabel}>{stage === 'completed' ? 'Final price' : 'Your price'}</Text>
                <Text style={styles.price}>{formatCurrency(stage === 'completed' ? finalPrice : quoted)}</Text>
              </View>
              {stage === 'completed' && finalPrice !== quoted && quoted > 0 ? (
                <Text style={styles.muted}>Quoted {formatCurrency(quoted)}</Text>
              ) : null}
            </View>

            {request?.description ? (
              <View style={styles.block}>
                <Text style={styles.blockLabel}>The job</Text>
                <Text style={styles.text}>{request.description}</Text>
              </View>
            ) : null}

            <View style={styles.block}>
              {quote.timelineDays ? (
                <View style={styles.meta}><Clock size={14} color={theme.colors.text.secondary} /><Text style={styles.metaText}>{quote.timelineDays} day{quote.timelineDays > 1 ? 's' : ''}</Text></View>
              ) : null}
              {quote.estimatedStartDate ? (
                <View style={styles.meta}><Calendar size={14} color={theme.colors.text.secondary} /><Text style={styles.metaText}>Start {fmtDate(quote.estimatedStartDate)}</Text></View>
              ) : null}
              {request?.completedAt ? (
                <View style={styles.meta}><Calendar size={14} color={theme.colors.text.secondary} /><Text style={styles.metaText}>Finished {fmtDate(request.completedAt)}</Text></View>
              ) : null}
              {quote.notes ? (
                <View style={styles.meta}><FileText size={14} color={theme.colors.text.secondary} /><Text style={styles.metaText}>{quote.notes}</Text></View>
              ) : null}
            </View>

            {stage === 'won' && contact ? (
              <View style={styles.block}>
                <Text style={styles.blockLabel}>Customer contact</Text>
                <View style={styles.meta}><MapPin size={14} color={theme.colors.text.secondary} /><Text style={styles.metaText}>{contact.address}</Text></View>
                <Pressable
                  style={styles.meta}
                  accessibilityRole="link"
                  onPress={() => contact.phone && contact.phone !== 'Not provided' && Linking.openURL(`tel:${contact.phone.replace(/\s+/g, '')}`)}
                >
                  <Phone size={14} color={theme.colors.primary} />
                  <Text style={[styles.metaText, styles.link]}>{contact.phone}</Text>
                </Pressable>
              </View>
            ) : null}

            {stage === 'completed' && typeof request?.rating === 'number' ? (
              <View style={styles.block}>
                <Text style={styles.blockLabel}>Customer review</Text>
                <ReviewStars rating={request.rating} size={16} />
                {request.review ? <Text style={[styles.text, { marginTop: 6 }]}>“{request.review}”</Text> : null}
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              testID={`btn-job-open-chat-${quote.id}`}
              accessibilityRole="button"
              onPress={openChat}
              disabled={opening}
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
            >
              {opening ? <ActivityIndicator color="#FFF" size="small" /> : <MessageCircle size={18} color="#FFF" />}
              <Text style={styles.primaryBtnText}>Open chat</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.45)' },
  backdrop: { flex: 1 },
  drawer: {
    width: '92%',
    maxWidth: 460,
    backgroundColor: theme.colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: -2, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  title: { fontSize: 20, fontWeight: '800', color: theme.colors.text.primary },
  sub: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, marginTop: 2 },
  close: { padding: 4 },
  body: { padding: 20, gap: 18 },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  priceLabel: { fontSize: theme.fontSize.xs, fontWeight: '700', color: theme.colors.text.tertiary, textTransform: 'uppercase', letterSpacing: 0.6 },
  price: { fontSize: 30, fontWeight: '800', color: theme.colors.text.primary, letterSpacing: -0.5 },
  muted: { fontSize: theme.fontSize.sm, color: theme.colors.text.tertiary },
  block: { gap: 8 },
  blockLabel: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.text.primary },
  text: { fontSize: theme.fontSize.md, color: theme.colors.text.secondary, lineHeight: 21 },
  meta: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  metaText: { flex: 1, fontSize: theme.fontSize.sm, color: theme.colors.text.secondary },
  link: { color: theme.colors.primary, fontWeight: '600' },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: theme.colors.border.light },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: theme.colors.primary,
  },
  primaryBtnText: { color: '#FFF', fontWeight: '700', fontSize: theme.fontSize.md },
});
