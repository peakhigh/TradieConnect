import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, Modal, Pressable, Linking } from 'react-native';
import { Page, PageHeader, Grid, Card, Badge, statusTone } from '../../components/layout';
import { EmptyState } from '../../components/UI/EmptyState';
import { ReviewStars } from '../../components/UI/ReviewsList';
import { useAuth } from '../../context/AuthContext';
import { useScreenNavigation, useOnRefocus } from '../../navigation/NavigationContext';
import { theme } from '../../theme/theme';
import {
  Calendar, Pencil, XCircle, AlertTriangle, MapPin, Phone, MessageCircle, ChevronRight, FileText,
} from 'lucide-react-native';
import { formatCurrency, timestampToReadable } from '../../utils/helpers';
import { runCloudFunction } from '../../services/cloudFunctions';
import { db, doc, getDoc } from '../../services/firebase';
import { useAlert } from '../../components/UI/AlertProvider';
import {
  useTradieJobs, stageOf, fetchJobContact, findJobChatRoom, toMillis,
  TradieQuote, JobContact, JobStage,
} from '../../components/tradie/useTradieJobs';
import { JobDetailsDrawer } from '../../components/tradie/JobDetailsDrawer';

type ContactState = JobContact | 'loading' | 'missing' | 'error';

const TABS: { key: JobStage; label: string; testID: string }[] = [
  { key: 'quotes', label: 'Quotes', testID: 'tab-my-quotes' },
  { key: 'won', label: 'Won', testID: 'tab-my-won' },
  { key: 'completed', label: 'Completed', testID: 'tab-my-completed' },
];

const STATUS_LABEL: Record<string, string> = {
  unlocked: 'Not quoted yet',
  pending: 'Quoted',
  quoted: 'Quoted',
  rejected: 'Declined',
  withdrawn: 'Withdrawn',
};

// Quotes store the start date as 'YYYY-MM-DD' (older rows: a Timestamp).
const toYmd = (v: any): string | undefined => {
  if (!v) return undefined;
  if (typeof v === 'string') return v;
  const ms = toMillis(v);
  if (!ms) return undefined;
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function TradieHistoryScreen({ tab: initialTab }: { tab?: string } = {}) {
  const { user } = useAuth();
  const navigation = useScreenNavigation();
  const { showAlert } = useAlert();
  // Opened from the dashboard with ?tab=won etc.: start on that tab.
  const [tab, setTab] = useState<JobStage>(
    initialTab === 'won' || initialTab === 'completed' ? initialTab : 'quotes'
  );
  const [withdrawTarget, setWithdrawTarget] = useState<TradieQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<TradieQuote | null>(null);
  const [contacts, setContacts] = useState<Record<string, ContactState>>({});

  const { quotes, requests, loading, refresh } = useTradieJobs(user?.id);
  useOnRefocus(refresh);

  const grouped = useMemo(() => {
    const g: Record<JobStage, TradieQuote[]> = { quotes: [], won: [], completed: [] };
    for (const q of quotes) g[stageOf(q, requests[q.serviceRequestId])].push(q);
    // Finished jobs: most recently finished first.
    g.completed.sort(
      (a, b) => toMillis(requests[b.serviceRequestId]?.completedAt) - toMillis(requests[a.serviceRequestId]?.completedAt)
    );
    return g;
  }, [quotes, requests]);

  // Won jobs show the customer's address and phone straight away.
  const loadContact = async (serviceRequestId: string) => {
    setContacts((c) => ({ ...c, [serviceRequestId]: 'loading' }));
    try {
      const contact = await fetchJobContact(serviceRequestId);
      setContacts((c) => ({ ...c, [serviceRequestId]: contact || 'missing' }));
    } catch (e: any) {
      // The rules deny reads of a contact doc that isn't there (older jobs),
      // so a denial means "no details", not a failure worth retrying.
      if (e?.code === 'permission-denied') {
        setContacts((c) => ({ ...c, [serviceRequestId]: 'missing' }));
        return;
      }
      console.error('Error loading contact details:', e);
      setContacts((c) => ({ ...c, [serviceRequestId]: 'error' }));
    }
  };
  // Only once the job itself has loaded: until then a finished job can look won.
  const wonKey = grouped.won.filter((q) => requests[q.serviceRequestId]).map((q) => q.serviceRequestId).join(',');
  useEffect(() => {
    grouped.won.forEach((q) => {
      if (requests[q.serviceRequestId] && !contacts[q.serviceRequestId]) loadContact(q.serviceRequestId);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wonKey]);

  const loadRequest = async (serviceRequestId: string) => {
    const reqSnap = await getDoc(doc(db, 'serviceRequests', serviceRequestId));
    return reqSnap.exists() ? { id: reqSnap.id, ...reqSnap.data() } : null;
  };

  // Edit a submitted quote: load its full request, then open SubmitQuote in edit mode.
  const handleEdit = async (quote: TradieQuote) => {
    try {
      navigation.navigate('SubmitQuote', {
        request: await loadRequest(quote.serviceRequestId),
        editQuote: {
          quoteId: quote.id,
          totalPrice: quote.totalPrice,
          timelineDays: quote.timelineDays,
          materialsCost: quote.materialsCost,
          laborCost: quote.laborCost,
          estimatedStartDate: toYmd(quote.estimatedStartDate),
          notes: quote.notes,
        },
      });
    } catch {
      showAlert('Error', 'Could not open this quote for editing.', undefined, { tone: 'destructive' });
    }
  };

  // Unlocked but never quoted: jump straight to the quote form.
  const handleWriteQuote = async (quote: TradieQuote) => {
    try {
      const request = await loadRequest(quote.serviceRequestId);
      if (!request) throw new Error('missing');
      navigation.navigate('SubmitQuote', { request });
    } catch {
      showAlert('Error', 'Could not open this job.', undefined, { tone: 'destructive' });
    }
  };

  const openChat = async (quote: TradieQuote) => {
    if (!user?.id) return;
    try {
      const roomId = await findJobChatRoom(quote.serviceRequestId, user.id);
      if (!roomId) {
        showAlert('No chat yet', 'There is no conversation for this job yet.', undefined, { tone: 'info' });
        return;
      }
      setDetail(null);
      navigation.navigate('Chat', { chatRoomId: roomId });
    } catch (e) {
      console.error('Error opening chat:', e);
      showAlert('Error', 'Could not open the chat.', undefined, { tone: 'destructive' });
    }
  };

  const confirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setBusy(true);
    try {
      await runCloudFunction('withdrawQuote', { quoteId: withdrawTarget.id });
      setWithdrawTarget(null);
    } catch (e: any) {
      showAlert('Error', e?.message || 'Failed to withdraw quote', undefined, { tone: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const tradeOf = (q: TradieQuote) => {
    const r = requests[q.serviceRequestId];
    return r?.trades?.join(', ') || q.trades?.join(', ') || q.tradeType || 'Service';
  };
  const whereOf = (q: TradieQuote) => q.suburb || q.postcode || '';
  const priceOf = (q: TradieQuote) => q.totalPrice ?? q.amount ?? 0;

  const renderContact = (q: TradieQuote) => {
    const contact = contacts[q.serviceRequestId];
    if (!contact || contact === 'loading') {
      return <ActivityIndicator size="small" color={theme.colors.primary} style={styles.contactLoading} />;
    }
    if (contact === 'missing') {
      return <Text style={styles.metaText}>Contact details are in your chat with the customer.</Text>;
    }
    if (contact === 'error') {
      // Fallback only: contact details normally load on their own.
      return (
        <TouchableOpacity
          testID={`btn-show-contact-${q.id}`}
          accessibilityRole="button"
          style={styles.outlineBtn}
          onPress={() => loadContact(q.serviceRequestId)}
        >
          <Phone size={14} color={theme.colors.primary} />
          <Text style={styles.outlineBtnText}>Show contact details</Text>
        </TouchableOpacity>
      );
    }
    const callable = contact.phone && contact.phone !== 'Not provided';
    return (
      <View style={styles.contactBox} testID={`contact-${q.id}`}>
        <View style={styles.metaItem}>
          <MapPin size={15} color={theme.colors.primary} />
          <Text style={styles.contactText}>{contact.address}</Text>
        </View>
        <Pressable
          style={styles.metaItem}
          accessibilityRole="link"
          disabled={!callable}
          onPress={() => Linking.openURL(`tel:${contact.phone.replace(/\s+/g, '')}`)}
        >
          <Phone size={15} color={theme.colors.primary} />
          <Text style={[styles.contactText, callable && styles.link]}>{contact.phone}</Text>
        </Pressable>
      </View>
    );
  };

  const renderQuoteCard = (q: TradieQuote) => (
    <Card key={q.id} testID={`my-quote-${q.id}`} style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          <Text style={styles.trade} numberOfLines={1}>{tradeOf(q)}</Text>
          {whereOf(q) ? <Text style={styles.where}>{whereOf(q)}</Text> : null}
        </View>
        <Badge label={STATUS_LABEL[q.status] || q.status} tone={statusTone(q.status)} />
      </View>
      <View style={styles.metaRow}>
        {q.status !== 'unlocked' ? <Text style={styles.price}>{formatCurrency(priceOf(q))}</Text> : null}
        <View style={styles.metaItem}>
          <Calendar size={14} color={theme.colors.text.tertiary} />
          <Text style={styles.metaText}>{timestampToReadable(q.quotedAt || q.createdAt)}</Text>
        </View>
      </View>
      {q.status === 'quoted' || q.status === 'pending' ? (
        <View style={styles.actionRow}>
          <TouchableOpacity testID={`btn-edit-quote-${q.id}`} accessibilityRole="button" style={styles.outlineBtn} onPress={() => handleEdit(q)}>
            <Pencil size={14} color={theme.colors.primary} />
            <Text style={styles.outlineBtnText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity testID={`btn-withdraw-quote-${q.id}`} accessibilityRole="button" style={[styles.outlineBtn, styles.dangerBtn]} onPress={() => setWithdrawTarget(q)}>
            <XCircle size={14} color={theme.colors.error} />
            <Text style={[styles.outlineBtnText, { color: theme.colors.error }]}>Withdraw</Text>
          </TouchableOpacity>
        </View>
      ) : q.status === 'unlocked' ? (
        <View style={styles.actionRow}>
          <TouchableOpacity testID={`btn-write-quote-${q.id}`} accessibilityRole="button" style={styles.solidBtn} onPress={() => handleWriteQuote(q)}>
            <FileText size={14} color="#FFF" />
            <Text style={styles.solidBtnText}>Write quote</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </Card>
  );

  const renderWonCard = (q: TradieQuote) => (
    <Card key={q.id} testID={`my-quote-${q.id}`} style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          <Text style={styles.trade} numberOfLines={1}>{tradeOf(q)}</Text>
          {whereOf(q) ? <Text style={styles.where}>{whereOf(q)}</Text> : null}
        </View>
        <Badge label="In progress" tone="brand" dot />
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.price}>{formatCurrency(priceOf(q))}</Text>
        {q.acceptedAt ? (
          <View style={styles.metaItem}>
            <Calendar size={14} color={theme.colors.text.tertiary} />
            <Text style={styles.metaText}>Hired {timestampToReadable(q.acceptedAt)}</Text>
          </View>
        ) : null}
      </View>
      {renderContact(q)}
      <View style={styles.actionRow}>
        <TouchableOpacity testID={`btn-open-chat-${q.id}`} accessibilityRole="button" style={styles.solidBtn} onPress={() => openChat(q)}>
          <MessageCircle size={14} color="#FFF" />
          <Text style={styles.solidBtnText}>Message customer</Text>
        </TouchableOpacity>
        <TouchableOpacity testID={`btn-job-details-${q.id}`} accessibilityRole="button" style={styles.outlineBtn} onPress={() => setDetail(q)}>
          <Text style={styles.outlineBtnText}>Job details</Text>
        </TouchableOpacity>
      </View>
    </Card>
  );

  const renderCompletedCard = (q: TradieQuote) => {
    const r = requests[q.serviceRequestId];
    const cancelled = r?.status === 'cancelled';
    const finalPrice = r?.finalPrice ?? priceOf(q);
    return (
      <Card key={q.id} testID={`my-quote-${q.id}`} style={styles.card} onPress={() => setDetail(q)} accessibilityLabel={`${tradeOf(q)}, open job`}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Text style={styles.trade} numberOfLines={1}>{tradeOf(q)}</Text>
            <Text style={styles.where}>
              {[whereOf(q), r?.completedAt ? `Finished ${timestampToReadable(r.completedAt)}` : ''].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <View style={styles.finalPrice}>
            <Text style={styles.price}>{formatCurrency(finalPrice)}</Text>
            <Text style={styles.finalLabel}>{cancelled ? 'Cancelled' : 'Final price'}</Text>
          </View>
        </View>
        {typeof r?.rating === 'number' ? (
          <View style={styles.review}>
            <ReviewStars rating={r.rating} />
            {r.review ? <Text style={styles.reviewText} numberOfLines={2}>“{r.review}”</Text> : null}
          </View>
        ) : !cancelled ? (
          <Text style={styles.metaText}>No review yet</Text>
        ) : null}
        <View style={styles.openRow}>
          <Text style={styles.openText}>Open job and chat</Text>
          <ChevronRight size={16} color={theme.colors.secondary} />
        </View>
      </Card>
    );
  };

  const list = grouped[tab];
  const empty = {
    quotes: { title: 'No quotes yet', message: 'Jobs you unlock and quote on show up here. Find jobs to get started.' },
    won: { title: 'No jobs in progress', message: 'When a customer hires you, the job and their contact details show up here.' },
    completed: { title: 'No finished jobs yet', message: 'Finished jobs, with the final price and the customer’s review, show up here.' },
  }[tab];

  return (
    <Page>
      <PageHeader title="My jobs" subtitle="Your quotes, jobs in progress and finished work." />

      <View style={styles.tabRow} accessibilityRole="tablist">
        {TABS.map((t) => {
          const active = tab === t.key;
          const count = grouped[t.key].length;
          return (
            <TouchableOpacity
              key={t.key}
              testID={t.testID}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
              onPress={() => setTab(t.key)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
              {!loading && count > 0 ? (
                <View style={[styles.tabCount, active && styles.tabCountActive]}>
                  <Text style={[styles.tabCountText, active && styles.tabCountTextActive]}>{count}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
      ) : list.length === 0 ? (
        <EmptyState title={empty.title} message={empty.message} />
      ) : (
        <Grid columns={{ phone: 1, desktop: 2 }} gap={14}>
          {list.map((q) => (tab === 'won' ? renderWonCard(q) : tab === 'completed' ? renderCompletedCard(q) : renderQuoteCard(q)))}
        </Grid>
      )}

      <JobDetailsDrawer
        quote={detail}
        request={detail ? requests[detail.serviceRequestId] : undefined}
        contact={detail && typeof contacts[detail.serviceRequestId] === 'object' ? (contacts[detail.serviceRequestId] as JobContact) : null}
        onClose={() => setDetail(null)}
        onOpenChat={openChat}
      />

      {/* Withdraw confirmation modal (cross-platform) */}
      <Modal
        visible={!!withdrawTarget}
        transparent
        animationType="fade"
        onRequestClose={() => !busy && setWithdrawTarget(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => !busy && setWithdrawTarget(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalIconRow}>
              <View style={styles.modalIconCircle}>
                <AlertTriangle size={24} color="#DC2626" />
              </View>
            </View>
            <Text style={styles.modalTitle}>Withdraw this quote?</Text>
            <Text style={styles.modalSubtitle}>
              Your quote will be removed and the customer notified. The $0.50 unlock fee is not
              refunded. This can't be undone.
            </Text>
            <View style={styles.modalButtonRow}>
              <TouchableOpacity style={styles.modalGoBackBtn} onPress={() => !busy && setWithdrawTarget(null)}>
                <Text style={styles.modalGoBackBtnText}>Go Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="btn-withdraw-confirm"
                accessibilityRole="button"
                style={styles.modalConfirmBtn}
                onPress={confirmWithdraw}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={styles.modalConfirmBtnText}>Withdraw</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: 32 },
  tabRow: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: 4,
    padding: 4,
    marginBottom: 20,
    borderRadius: 12,
    backgroundColor: theme.colors.surfaceSecondary,
    maxWidth: '100%',
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 9,
  },
  tabBtnActive: { backgroundColor: theme.colors.surface, ...theme.shadows.xs },
  tabText: { fontSize: theme.fontSize.sm, fontWeight: '600', color: theme.colors.text.secondary },
  tabTextActive: { color: theme.colors.text.primary },
  tabCount: { minWidth: 20, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 10, backgroundColor: theme.colors.border.light, alignItems: 'center' },
  tabCountActive: { backgroundColor: theme.colors.primary },
  tabCountText: { fontSize: 11, fontWeight: '700', color: theme.colors.text.secondary },
  tabCountTextActive: { color: '#FFF' },
  card: { height: '100%', gap: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  cardHeaderLeft: { flex: 1, minWidth: 0 },
  trade: { fontSize: theme.fontSize.lg, fontWeight: '700', color: theme.colors.text.primary },
  where: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, marginTop: 2 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  price: { fontSize: 20, fontWeight: '800', color: theme.colors.text.primary, letterSpacing: -0.3 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary },
  contactLoading: { alignSelf: 'flex-start' },
  contactBox: {
    gap: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: theme.colors.primary + '0D',
  },
  contactText: { flex: 1, fontSize: theme.fontSize.md, color: theme.colors.text.primary, fontWeight: '600' },
  link: { color: theme.colors.primary },
  finalPrice: { alignItems: 'flex-end' },
  finalLabel: { fontSize: theme.fontSize.xs, color: theme.colors.text.tertiary, marginTop: 2 },
  review: { gap: 6 },
  reviewText: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, fontStyle: 'italic' },
  openRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 'auto' as any },
  openText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.secondary },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 'auto' as any },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexGrow: 1,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.surface,
  },
  outlineBtnText: { fontSize: theme.fontSize.sm, fontWeight: '600', color: theme.colors.primary },
  dangerBtn: { borderColor: theme.colors.error },
  solidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexGrow: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: theme.colors.primary,
  },
  solidBtnText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: '#FFF' },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalCard: {
    backgroundColor: '#FFF', borderRadius: 16, padding: 24, width: '100%', maxWidth: 380,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
  },
  modalIconRow: { alignItems: 'center', marginBottom: 12 },
  modalIconCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FEE2E2', justifyContent: 'center', alignItems: 'center' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937', textAlign: 'center', marginBottom: 8 },
  modalSubtitle: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  modalButtonRow: { flexDirection: 'row', gap: 12 },
  modalGoBackBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center', backgroundColor: '#FFF' },
  modalGoBackBtnText: { fontSize: 15, fontWeight: '600', color: '#6B7280' },
  modalConfirmBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DC2626' },
  modalConfirmBtnText: { fontSize: 15, fontWeight: '600', color: '#FFF' },
});
