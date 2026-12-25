import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Page, PageHeader, Grid, StatTile, Section, Card } from '../../components/layout';
import { SimpleButton as Button } from '../../components/UI/SimpleButton';
import { useResponsive } from '../../hooks/useResponsive';
import { theme } from '../../theme/theme';
import { useAuth } from '../../context/AuthContext';
import { useScreenNavigation } from '../../navigation/NavigationContext';
import { useFetchDocs } from '../../hooks/useFetchDocs';
import { formatCurrency, formatCompactCurrency, formatTimeAgo } from '../../utils/helpers';
import {
  Search, Wallet, TrendingUp, MessageCircle, Star,
  CheckCircle2, XCircle, FileText, Unlock, Gift, Briefcase, RotateCcw,
} from 'lucide-react-native';

// Convert any Firestore timestamp shape to epoch millis for sorting/formatting.
const toMillis = (ts: any): number => {
  if (!ts) return 0;
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  if (ts.seconds || ts._seconds) return (ts.seconds || ts._seconds) * 1000;
  const d = new Date(ts);
  return isNaN(d.getTime()) ? 0 : d.getTime();
};

interface QuoteDoc {
  id: string;
  status: string;
  amount?: number;
  totalPrice?: number;
  trades?: string[];
  tradeType?: string;
  suburb?: string;
  createdAt?: any;
}

interface WalletTxnDoc {
  id: string;
  type: 'recharge' | 'unlock' | 'bonus';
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

export default function TradieDashboard() {
  const { user } = useAuth();
  const navigation = useScreenNavigation();
  const { isDesktop } = useResponsive();

  const { documents: quotes, loading: quotesLoading } = useFetchDocs<QuoteDoc>({
    collectionName: 'quotes',
    wheres: [['tradieId', '==', user?.id || '']],
    orderBys: [['createdAt', 'desc']],
    limitCount: 8,
    subscribe: true,
  });

  const { documents: walletTxns, loading: txnsLoading } = useFetchDocs<WalletTxnDoc>({
    collectionName: 'walletTransactions',
    wheres: [['userId', '==', user?.id || '']],
    orderBys: [['createdAt', 'desc']],
    limitCount: 8,
    subscribe: true,
  });

  const activityLoading = quotesLoading || txnsLoading;

  const activity = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [];

    for (const q of quotes) {
      const trade = q.trades?.join(', ') || q.tradeType || 'a request';
      const where = q.suburb ? ` in ${q.suburb}` : '';
      const value = q.amount ?? q.totalPrice ?? 0;
      if (q.status === 'accepted') {
        items.push({ id: `q-${q.id}`, icon: CheckCircle2, color: theme.colors.success, title: 'Quote accepted', subtitle: `${trade}${where} • ${formatCurrency(value)}`, millis: toMillis(q.createdAt) });
      } else if (q.status === 'rejected') {
        items.push({ id: `q-${q.id}`, icon: XCircle, color: theme.colors.error, title: 'Quote declined', subtitle: `${trade}${where} • ${formatCurrency(value)}`, millis: toMillis(q.createdAt) });
      } else if (q.status === 'unlocked') {
        items.push({ id: `q-${q.id}`, icon: Unlock, color: theme.colors.primary, title: 'Request unlocked', subtitle: `${trade}${where}`, millis: toMillis(q.createdAt) });
      } else {
        items.push({ id: `q-${q.id}`, icon: FileText, color: theme.colors.warning, title: 'Quote submitted', subtitle: `${trade}${where} • ${formatCurrency(value)}`, millis: toMillis(q.createdAt) });
      }
    }

    for (const t of walletTxns) {
      const amt = t.amount ?? 0;
      if (t.type === 'recharge') {
        items.push({ id: `w-${t.id}`, icon: Wallet, color: theme.colors.success, title: 'Wallet recharged', subtitle: t.description || `+${formatCurrency(Math.abs(amt))}`, millis: toMillis(t.createdAt) });
      } else if (t.type === 'bonus') {
        items.push({ id: `w-${t.id}`, icon: Gift, color: theme.colors.success, title: 'Bonus credited', subtitle: t.description || `+${formatCurrency(Math.abs(amt))}`, millis: toMillis(t.createdAt) });
      } else if (t.type === 'unlock') {
        items.push({ id: `w-${t.id}`, icon: Unlock, color: theme.colors.primary, title: 'Request unlocked', subtitle: t.description || `-${formatCurrency(Math.abs(amt))}`, millis: toMillis(t.createdAt) });
      } else if (t.type === 'earning') {
        items.push({ id: `w-${t.id}`, icon: Briefcase, color: theme.colors.success, title: 'Job earning', subtitle: t.description || `+${formatCurrency(Math.abs(amt))}`, millis: toMillis(t.createdAt) });
      } else if (t.type === 'refund') {
        items.push({ id: `w-${t.id}`, icon: RotateCcw, color: theme.colors.success, title: 'Unlock refunded', subtitle: t.description || `+${formatCurrency(Math.abs(amt))}`, millis: toMillis(t.createdAt) });
      }
    }

    return items.sort((a, b) => b.millis - a.millis).slice(0, 6);
  }, [quotes, walletTxns]);

  const handleExploreJobs = () => {
    navigation.navigate('Explorer');
  };

  const handleViewWallet = () => {
    navigation.navigate('Wallet');
  };

  const handleViewMessages = () => {
    navigation.navigate('Messages');
  };

  const rating = Number(user?.rating || 0);
  const firstName = user?.firstName ? `, ${user.firstName}` : '';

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
          activity.map((item, i) => {
            const Icon = item.icon;
            return (
              <View key={item.id} style={[styles.activityRow, i > 0 && styles.activityDivider]}>
                <View style={[styles.activityIcon, { backgroundColor: item.color + '1F' }]}>
                  <Icon size={18} color={item.color} />
                </View>
                <View style={styles.activityContent}>
                  <Text style={styles.activityTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.activitySubtitle} numberOfLines={1}>{item.subtitle}</Text>
                </View>
                {item.millis > 0 ? <Text style={styles.activityTime}>{formatTimeAgo(new Date(item.millis))}</Text> : null}
              </View>
            );
          })
        )}
      </Card>
    </Section>
  );

  const shortcuts = (
    <Section title="Shortcuts">
      <Grid columns={{ phone: 2 }} gap={12}>
        {[
          { icon: Search, title: 'Find jobs', text: 'Browse open requests', onPress: handleExploreJobs, tone: theme.colors.primary },
          { icon: Wallet, title: 'Wallet', text: 'Balance and top ups', onPress: handleViewWallet, tone: theme.colors.success },
          { icon: MessageCircle, title: 'Messages', text: 'Chat with customers', onPress: handleViewMessages, tone: theme.colors.secondary },
          { icon: TrendingUp, title: 'Insights', text: 'Demand by suburb', onPress: () => navigation.navigate('Insights'), tone: '#B45309' },
        ].map(({ icon: Icon, title, text, onPress, tone }) => (
          <Card key={title} onPress={onPress} style={styles.shortcut} accessibilityLabel={title}>
            <View style={[styles.shortcutIcon, { backgroundColor: tone + '1A' }]}><Icon size={20} color={tone} /></View>
            <Text style={styles.shortcutTitle}>{title}</Text>
            <Text style={styles.shortcutText}>{text}</Text>
          </Card>
        ))}
      </Grid>
    </Section>
  );

  return (
    <Page>
      <PageHeader
        eyebrow="Tradie dashboard"
        title={`Welcome back${firstName}`}
        subtitle="New jobs, quotes and your wallet in one place."
        actions={<Button title="Find jobs" onPress={handleExploreJobs} leftIcon={<Search size={18} color="#FFFFFF" />} />}
      />

      <Grid columns={{ phone: 2, desktop: 4 }} gap={12} style={styles.stats}>
        <StatTile label="Wallet balance" value={formatCurrency(user?.walletBalance || 0)} icon={Wallet} tone="success" onPress={handleViewWallet} />
        <StatTile label="Jobs completed" value={user?.totalJobs || 0} icon={Briefcase} tone="brand" />
        <StatTile label="Rating" value={rating > 0 ? rating.toFixed(1) : '–'} icon={Star} tone="accent" hint={rating > 0 ? undefined : 'No reviews yet'} />
        <StatTile label="Total earned" value={formatCompactCurrency((user as any)?.totalEarnings || 0)} icon={TrendingUp} tone="info" onPress={handleViewWallet} />
      </Grid>

      {isDesktop ? (
        <View style={styles.columns}>
          <View style={styles.mainCol}>{activityCard}</View>
          <View style={styles.sideCol}>{shortcuts}</View>
        </View>
      ) : (
        <>
          {activityCard}
          {shortcuts}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  stats: { marginBottom: 28 },
  columns: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  mainCol: { flex: 3, minWidth: 0 },
  sideCol: { flex: 2, minWidth: 0 },
  emptyState: { padding: 24, alignItems: 'center' },
  emptyStateText: { color: theme.colors.text.secondary, textAlign: 'center' },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  activityDivider: { borderTopWidth: 1, borderTopColor: theme.colors.border.light },
  activityIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  activityContent: { flex: 1, minWidth: 0 },
  activityTitle: { fontSize: theme.fontSize.md, fontWeight: '600', color: theme.colors.text.primary },
  activitySubtitle: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, marginTop: 2 },
  activityTime: { fontSize: theme.fontSize.xs, color: theme.colors.text.tertiary },
  shortcut: { height: '100%' },
  shortcutIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  shortcutTitle: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text.primary },
  shortcutText: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, marginTop: 2 },
});
