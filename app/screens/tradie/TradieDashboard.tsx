import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { Page, PageHeader, Grid, StatTile, Section, Card, Badge } from '../../components/layout';
import { SimpleButton as Button } from '../../components/UI/SimpleButton';
import { LowBalanceBanner } from '../../components/tradie/LowBalanceBanner';
import { useTradieJobs, stageOf, toMillis, TradieQuote, JobStage } from '../../components/tradie/useTradieJobs';
import { useResponsive } from '../../hooks/useResponsive';
import { theme } from '../../theme/theme';
import { useAuth } from '../../context/AuthContext';
import { useScreenNavigation, useOnRefocus } from '../../navigation/NavigationContext';
import { useFetchDocs } from '../../hooks/useFetchDocs';
import { formatCurrency, formatCompactCurrency, formatTimeAgo } from '../../utils/helpers';
import {
  Search, Wallet, TrendingUp, MessageCircle, Star, ChevronRight, Hammer, FileText, Trophy,
  CheckCircle2, XCircle, Unlock, Gift, Briefcase, RotateCcw, MapPin,
} from 'lucide-react-native';

interface WalletTxnDoc {
  id: string;
  type: 'recharge' | 'unlock' | 'bonus' | 'earning' | 'refund' | 'commission';
  amount?: number;
  description?: string;
  createdAt?: any;
}

interface ActivityItem {
  id: string;
  icon: any;
  color: string;
  title: string;
  subtitle: string;
  millis: number;
}

const ACTIVITY_STEP = 4;

export default function TradieDashboard() {
  const { user } = useAuth();
  const navigation = useScreenNavigation();
  const { isDesktop, isPhone } = useResponsive();
  const [activityShown, setActivityShown] = useState(ACTIVITY_STEP);

  const { quotes, requests, loading: jobsLoading, refresh } = useTradieJobs(user?.id);
  useOnRefocus(refresh);

  const { documents: walletTxns, loading: txnsLoading } = useFetchDocs<WalletTxnDoc>({
    collectionName: 'walletTransactions',
    wheres: [['userId', '==', user?.id || '']],
    orderBys: [['createdAt', 'desc']],
    limitCount: 10,
    subscribe: true,
  });

  const stages = useMemo(() => {
    const g: Record<JobStage, TradieQuote[]> = { quotes: [], won: [], completed: [] };
    for (const q of quotes) g[stageOf(q, requests[q.serviceRequestId])].push(q);
    return g;
  }, [quotes, requests]);
  const awaiting = stages.quotes.filter((q) => q.status === 'quoted' || q.status === 'pending');
  const notQuoted = stages.quotes.filter((q) => q.status === 'unlocked');

  const activity = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [];
    for (const q of quotes.slice(0, 10)) {
      const trade = q.trades?.join(', ') || q.tradeType || 'a request';
      const where = q.suburb ? ` in ${q.suburb}` : q.postcode ? ` in ${q.postcode}` : '';
      const value = q.totalPrice ?? q.amount ?? 0;
      const millis = toMillis(q.acceptedAt || q.quotedAt || q.createdAt);
      if (q.status === 'accepted') {
        items.push({ id: `q-${q.id}`, icon: CheckCircle2, color: theme.colors.success, title: 'You were hired', subtitle: `${trade}${where} • ${formatCurrency(value)}`, millis });
      } else if (q.status === 'rejected') {
        items.push({ id: `q-${q.id}`, icon: XCircle, color: theme.colors.error, title: 'Quote declined', subtitle: `${trade}${where} • ${formatCurrency(value)}`, millis });
      } else if (q.status === 'unlocked') {
        items.push({ id: `q-${q.id}`, icon: Unlock, color: theme.colors.primary, title: 'Job unlocked', subtitle: `${trade}${where}`, millis });
      } else if (q.status === 'quoted' || q.status === 'pending') {
        items.push({ id: `q-${q.id}`, icon: FileText, color: theme.colors.warning, title: 'Quote sent', subtitle: `${trade}${where} • ${formatCurrency(value)}`, millis });
      }
    }
    for (const t of walletTxns) {
      const amt = Math.abs(t.amount ?? 0);
      const map: Partial<Record<WalletTxnDoc['type'], [any, string, string]>> = {
        recharge: [Wallet, theme.colors.success, 'Wallet recharged'],
        bonus: [Gift, theme.colors.success, 'Bonus credited'],
        earning: [Briefcase, theme.colors.success, 'Job earning'],
        refund: [RotateCcw, theme.colors.success, 'Unlock refunded'],
      };
      const m = map[t.type];
      if (m) items.push({ id: `w-${t.id}`, icon: m[0], color: m[1], title: m[2], subtitle: t.description || `+${formatCurrency(amt)}`, millis: toMillis(t.createdAt) });
    }
    return items.sort((a, b) => b.millis - a.millis).slice(0, 12);
  }, [quotes, walletTxns]);

  const goJobs = (tab?: JobStage) => navigation.navigate('History', tab ? { tab } : undefined);
  const goExplorer = () => navigation.navigate('Explorer');
  const goWallet = () => navigation.navigate('Wallet');

  const rating = Number(user?.rating || 0);
  const firstName = user?.firstName ? `, ${user.firstName}` : '';
  const trades: string[] = user?.interestedTrades || [];
  const areas: string[] = user?.interestedSuburbs || [];

  // --- "Next up": one clear thing to do, most urgent first ---
  const nextUp = (() => {
    if (jobsLoading) {
      return <Card style={styles.hero}><ActivityIndicator color={theme.colors.primary} /></Card>;
    }
    if (stages.won.length > 0) {
      const job = stages.won[0];
      const more = stages.won.length - 1;
      return (
        <Card style={[styles.hero, styles.heroWon]} testID="dashboard-next-won">
          <View style={styles.heroTop}>
            <Badge label={`In progress · ${stages.won.length}`} tone="brand" dot />
          </View>
          <Text style={styles.heroTitle}>{job.trades?.join(', ') || 'Your next job'}</Text>
          <View style={styles.heroMeta}>
            {job.suburb || job.postcode ? (
              <View style={styles.metaItem}><MapPin size={14} color={theme.colors.text.secondary} /><Text style={styles.metaText}>{job.suburb || job.postcode}</Text></View>
            ) : null}
            <Text style={styles.heroPrice}>{formatCurrency(job.totalPrice ?? job.amount ?? 0)}</Text>
          </View>
          <Text style={styles.heroBody}>
            The customer’s address and phone are ready in My jobs{more > 0 ? `, along with ${more} more job${more > 1 ? 's' : ''}` : ''}.
          </Text>
          <View style={styles.heroActions}>
            <Button title="Open my jobs" testID="btn-dashboard-open-won" onPress={() => goJobs('won')} leftIcon={<Hammer size={16} color="#FFF" />} />
          </View>
        </Card>
      );
    }
    if (notQuoted.length > 0) {
      return (
        <Card style={styles.hero} testID="dashboard-next-quote">
          <Badge label="Finish your quotes" tone="warning" dot />
          <Text style={styles.heroTitle}>
            {notQuoted.length} unlocked job{notQuoted.length > 1 ? 's' : ''} without a quote
          </Text>
          <Text style={styles.heroBody}>You’ve paid to see {notQuoted.length > 1 ? 'these jobs' : 'this job'}. Send a price before another tradie does.</Text>
          <View style={styles.heroActions}>
            <Button title="Write a quote" testID="btn-dashboard-write-quote" onPress={() => goJobs('quotes')} leftIcon={<FileText size={16} color="#FFF" />} />
          </View>
        </Card>
      );
    }
    return (
      <Card style={styles.hero} testID="dashboard-next-find">
        <Badge label="Find work" tone="info" dot />
        <Text style={styles.heroTitle}>Find your next job</Text>
        {trades.length || areas.length ? (
          <View style={styles.chips}>
            {trades.slice(0, 4).map((t) => <Badge key={`t-${t}`} label={t} tone="brand" />)}
            {areas.slice(0, 4).map((a) => <Badge key={`a-${a}`} label={a} tone="neutral" />)}
          </View>
        ) : null}
        <Text style={styles.heroBody}>Browse open requests for your trades and areas, unlock one and send a quote.</Text>
        <View style={styles.heroActions}>
          <Button title="Find jobs" testID="btn-dashboard-find-jobs" onPress={goExplorer} leftIcon={<Search size={16} color="#FFF" />} />
        </View>
      </Card>
    );
  })();

  // --- Pipeline: where every job stands, one tap into My jobs ---
  const pipeline = (
    <Section title="Your jobs" actionLabel="See all" onAction={() => goJobs()}>
      <Card padding={0}>
        {[
          { key: 'quotes' as JobStage, icon: FileText, tone: theme.colors.warning, label: 'Quotes waiting on a customer', count: awaiting.length },
          { key: 'won' as JobStage, icon: Trophy, tone: theme.colors.primary, label: 'Won, in progress', count: stages.won.length },
          { key: 'completed' as JobStage, icon: CheckCircle2, tone: theme.colors.success, label: 'Finished', count: stages.completed.length },
        ].map((row, i) => {
          const Icon = row.icon;
          return (
            <Pressable
              key={row.key}
              testID={`dashboard-pipeline-${row.key}`}
              accessibilityRole="button"
              onPress={() => goJobs(row.key)}
              style={({ hovered, pressed }: any) => [styles.pipeRow, i > 0 && styles.divider, (hovered || pressed) && styles.rowHover]}
            >
              <View style={[styles.rowIcon, { backgroundColor: row.tone + '1F' }]}><Icon size={18} color={row.tone} /></View>
              <Text style={styles.pipeLabel}>{row.label}</Text>
              <Text style={styles.pipeCount}>{jobsLoading ? '–' : row.count}</Text>
              <ChevronRight size={16} color={theme.colors.text.tertiary} />
            </Pressable>
          );
        })}
      </Card>
    </Section>
  );

  const activityLoading = jobsLoading || txnsLoading;
  const activityCard = (
    <Section title="Recent activity">
      <Card padding={0}>
        {activityLoading ? (
          <View style={styles.emptyState}><ActivityIndicator color={theme.colors.primary} /></View>
        ) : activity.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No activity yet. Unlock a job in Find jobs to get started.</Text>
          </View>
        ) : (
          <>
            {activity.slice(0, activityShown).map((item, i) => {
              const Icon = item.icon;
              return (
                <View key={item.id} style={[styles.activityRow, i > 0 && styles.divider]}>
                  <View style={[styles.rowIcon, { backgroundColor: item.color + '1F' }]}><Icon size={18} color={item.color} /></View>
                  <View style={styles.activityContent}>
                    <Text style={styles.activityTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.activitySubtitle} numberOfLines={1}>{item.subtitle}</Text>
                  </View>
                  {item.millis > 0 ? <Text style={styles.activityTime}>{formatTimeAgo(new Date(item.millis))}</Text> : null}
                </View>
              );
            })}
            {activity.length > activityShown ? (
              <Pressable testID="btn-activity-more" accessibilityRole="button" onPress={() => setActivityShown((n) => n + ACTIVITY_STEP * 2)} style={[styles.moreRow, styles.divider]}>
                <Text style={styles.moreText}>Show more</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </Card>
    </Section>
  );

  const shortcuts = (
    <Section title="Shortcuts">
      <Card padding={0}>
        {[
          { icon: Search, title: 'Find jobs', onPress: goExplorer, tone: theme.colors.primary },
          { icon: MessageCircle, title: 'Messages', onPress: () => navigation.navigate('Messages'), tone: theme.colors.secondary },
          { icon: Wallet, title: 'Wallet and top ups', onPress: goWallet, tone: theme.colors.success },
          { icon: TrendingUp, title: 'Insights: demand by area', onPress: () => navigation.navigate('Insights'), tone: '#B45309' },
        ].map(({ icon: Icon, title, onPress, tone }, i) => (
          <Pressable
            key={title}
            accessibilityRole="button"
            onPress={onPress}
            style={({ hovered, pressed }: any) => [styles.pipeRow, i > 0 && styles.divider, (hovered || pressed) && styles.rowHover]}
          >
            <View style={[styles.rowIcon, { backgroundColor: tone + '1A' }]}><Icon size={18} color={tone} /></View>
            <Text style={styles.pipeLabel}>{title}</Text>
            <ChevronRight size={16} color={theme.colors.text.tertiary} />
          </Pressable>
        ))}
      </Card>
    </Section>
  );

  return (
    <Page>
      <PageHeader
        eyebrow="Tradie dashboard"
        title={`Welcome back${firstName}`}
        subtitle={isPhone ? undefined : 'Your next step, your jobs and your wallet at a glance.'}
        actions={isPhone ? undefined : <Button title="Find jobs" onPress={goExplorer} leftIcon={<Search size={18} color="#FFFFFF" />} />}
      />

      <LowBalanceBanner balance={user?.walletBalance} onRecharge={() => navigation.navigate('Wallet', { recharge: '1' })} style={styles.banner} />

      <Grid columns={{ phone: 2, desktop: 4 }} gap={12} style={styles.stats}>
        <StatTile label="Wallet balance" value={formatCurrency(user?.walletBalance || 0)} icon={Wallet} tone="success" onPress={goWallet} testID="stat-wallet" />
        <StatTile label="Rating" value={rating > 0 ? rating.toFixed(1) : '–'} icon={Star} tone="accent" hint={rating > 0 ? `${user?.totalJobs || 0} ${(user?.totalJobs || 0) === 1 ? 'job' : 'jobs'} completed` : 'No reviews yet'} testID="stat-rating" />
        <StatTile label="Won, in progress" value={jobsLoading ? '–' : stages.won.length} icon={Hammer} tone="brand" onPress={() => goJobs('won')} testID="stat-won" />
        <StatTile label="Total earned" value={formatCompactCurrency(user?.totalEarnings || 0)} icon={TrendingUp} tone="info" onPress={goWallet} testID="stat-earned" />
      </Grid>

      {isDesktop ? (
        <View style={styles.columns}>
          <View style={styles.mainCol}>
            <Section title="Next up">{nextUp}</Section>
            {activityCard}
          </View>
          <View style={styles.sideCol}>
            {pipeline}
            {shortcuts}
          </View>
        </View>
      ) : (
        <>
          <Section title="Next up">{nextUp}</Section>
          {pipeline}
          {activityCard}
          {shortcuts}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  banner: { marginBottom: 16 },
  stats: { marginBottom: 28 },
  columns: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  mainCol: { flex: 3, minWidth: 0 },
  sideCol: { flex: 2, minWidth: 0 },
  hero: { gap: 10, padding: 22, minHeight: 120, justifyContent: 'center' },
  heroWon: { borderColor: theme.colors.primary + '40', borderLeftWidth: 4, borderLeftColor: theme.colors.primary },
  heroTop: { flexDirection: 'row' },
  heroTitle: { fontSize: 22, fontWeight: '800', color: theme.colors.text.primary, letterSpacing: -0.3 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 14 },
  heroPrice: { fontSize: theme.fontSize.lg, fontWeight: '700', color: theme.colors.text.primary },
  heroBody: { fontSize: theme.fontSize.md, color: theme.colors.text.secondary, lineHeight: 21 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary },
  pipeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  rowHover: { backgroundColor: theme.colors.surfaceSecondary },
  pipeLabel: { flex: 1, fontSize: theme.fontSize.md, fontWeight: '600', color: theme.colors.text.primary },
  pipeCount: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text.primary },
  divider: { borderTopWidth: 1, borderTopColor: theme.colors.border.light },
  emptyState: { padding: 24, alignItems: 'center' },
  emptyStateText: { color: theme.colors.text.secondary, textAlign: 'center' },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  rowIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  activityContent: { flex: 1, minWidth: 0 },
  activityTitle: { fontSize: theme.fontSize.md, fontWeight: '600', color: theme.colors.text.primary },
  activitySubtitle: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, marginTop: 2 },
  activityTime: { fontSize: theme.fontSize.xs, color: theme.colors.text.tertiary },
  moreRow: { paddingVertical: 12, alignItems: 'center' },
  moreText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.secondary },
});
