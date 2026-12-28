import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { db, collection, getDocs, query, where, limit } from '../../services/firebase';
import { runCloudFunction } from '../../services/cloudFunctions';
import { useAuth } from '../../context/AuthContext';
import { theme } from '../../theme/theme';
import { formatCurrency } from '../../utils/helpers';
import {
  Users, UserRound, HardHat, Clock, Wallet, Unlock, Percent, CircleDollarSign,
  CheckCircle2, RefreshCw, LogOut, LayoutDashboard, Receipt, Activity,
} from 'lucide-react-native';
import { useAlert } from '../../components/UI/AlertProvider';
import { Page, PageHeader, Grid, StatTile, Section, Card } from '../../components/layout';
import { useResponsive } from '../../hooks/useResponsive';
import { AdminTabs, AdminTab } from '../../components/admin/AdminTabs';
import AdminUsersPanel from './AdminUsersPanel';
import AdminMoneyPanel from './AdminMoneyPanel';
import AdminActivityPanel from './AdminActivityPanel';

interface AdminStats {
  totalUsers: number;
  totalCustomers: number;
  totalTradies: number;
  pendingApprovals: number;
  totalRevenue: number;
  unlockRevenue: number;
  commissionRevenue: number;
  totalUnlocks: number;
}

interface PendingTradie {
  id: string;
  displayName: string;
  businessName?: string;
}

type TabKey = 'overview' | 'users' | 'money' | 'activity';

const ZERO: AdminStats = {
  totalUsers: 0, totalCustomers: 0, totalTradies: 0, pendingApprovals: 0,
  totalRevenue: 0, unlockRevenue: 0, commissionRevenue: 0, totalUnlocks: 0,
};

export default function AdminDashboard() {
  const { signOut } = useAuth();
  const { showAlert } = useAlert();
  const { isDesktop } = useResponsive();
  const [tab, setTab] = useState<TabKey>('overview');
  const [stats, setStats] = useState<AdminStats>(ZERO);
  const [pending, setPending] = useState<PendingTradie[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Bumped by refresh: each tab reloads its own list.
  const [reloadKey, setReloadKey] = useState(0);
  // Money tab limited to one user's wallet (opened from the Users tab).
  const [walletUser, setWalletUser] = useState<{ id: string; name: string } | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      // Platform totals (server-side, admin-checked) and tradies awaiting approval.
      const [s, pendingSnap] = await Promise.all([
        runCloudFunction<AdminStats>('getAdminStats', {}),
        getDocs(
          query(collection(db, 'users'), where('userType', '==', 'tradie'), where('isApproved', '==', false), limit(25))
        ),
      ]);
      setStats({ ...ZERO, ...s });
      setPending(
        pendingSnap.docs.map((d: any) => {
          const u = d.data();
          return {
            id: d.id,
            displayName: u.displayName || `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Unknown',
            businessName: u.businessName,
          };
        })
      );
    } catch (e: any) {
      showAlert('Error', e?.message || 'Failed to load admin data', undefined, { tone: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadOverview(); }, [loadOverview]);

  const refresh = () => {
    loadOverview();
    setReloadKey((k) => k + 1);
  };

  const approve = async (userId: string) => {
    setBusyId(userId);
    try {
      await runCloudFunction('adminSetTradieApproval', { userId, approved: true });
      await loadOverview();
    } catch (e: any) {
      showAlert('Error', e?.message || 'Action failed', undefined, { tone: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const tabs: AdminTab<TabKey>[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard, count: stats.pendingApprovals || undefined },
    { key: 'users', label: 'Users', icon: Users },
    { key: 'money', label: 'Money', icon: Receipt },
    { key: 'activity', label: 'Activity', icon: Activity },
  ];

  const avgUnlock = stats.totalUnlocks > 0 ? stats.unlockRevenue / stats.totalUnlocks : 0;

  const approvals = (
    <Section title="Tradies awaiting approval" count={stats.pendingApprovals}>
      {pending.length === 0 ? (
        <Card padding={16}>
          <Text style={styles.empty}>No tradies awaiting approval.</Text>
        </Card>
      ) : (
        <Card padding={0} style={styles.clip}>
          {pending.map((u, i) => (
            <View key={u.id} style={[styles.pendingRow, i > 0 && styles.rowDivider]}>
              <View style={styles.pendingText}>
                <Text style={styles.pendingName} numberOfLines={1}>{u.displayName}</Text>
                <Text style={styles.pendingMeta} numberOfLines={1}>{u.businessName || 'Tradie'}</Text>
              </View>
              {busyId === u.id ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : (
                <Pressable
                  testID={`btn-approve-${u.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Approve ${u.displayName}`}
                  style={({ hovered }: any) => [styles.approveBtn, hovered && styles.approveBtnHover]}
                  onPress={() => approve(u.id)}
                >
                  <CheckCircle2 size={14} color="#fff" />
                  <Text style={styles.approveText}>Approve</Text>
                </Pressable>
              )}
            </View>
          ))}
        </Card>
      )}
    </Section>
  );

  const latestActivity = (
    <Section title="Latest activity" actionLabel="See all" onAction={() => setTab('activity')}>
      <AdminActivityPanel reloadKey={reloadKey} pageSize={8} preview />
    </Section>
  );

  return (
    <Page refreshing={loading} onRefresh={refresh} testID="admin-dashboard">
      <PageHeader
        eyebrow="Admin"
        title="Platform"
        subtitle="Approve tradies, manage users and follow the money"
        actions={
          <View style={styles.headerActions}>
            <Pressable testID="btn-admin-refresh" accessibilityRole="button" accessibilityLabel="Refresh" style={styles.iconBtn} onPress={refresh}>
              <RefreshCw size={18} color={theme.colors.primary} />
            </Pressable>
            <Pressable testID="btn-admin-sign-out" accessibilityRole="button" accessibilityLabel="Sign out" style={styles.iconBtn} onPress={signOut}>
              <LogOut size={18} color={theme.colors.error} />
            </Pressable>
          </View>
        }
      />

      <AdminTabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === 'overview' ? (
        loading && stats === ZERO ? (
          <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
        ) : (
          <>
            <Grid columns={{ phone: 2, desktop: 4 }} gap={12} style={styles.grid}>
              <StatTile label="Users" value={stats.totalUsers} icon={Users} tone="brand" onPress={() => setTab('users')} testID="stat-admin-users" />
              <StatTile label="Customers" value={stats.totalCustomers} icon={UserRound} tone="info" />
              <StatTile label="Tradies" value={stats.totalTradies} icon={HardHat} tone="success" />
              <StatTile label="Awaiting approval" value={stats.pendingApprovals} icon={Clock} tone="warning" />
            </Grid>
            <Grid columns={{ phone: 2, desktop: 4 }} gap={12} style={styles.gridLast}>
              <StatTile label="Total revenue" value={formatCurrency(stats.totalRevenue)} icon={CircleDollarSign} tone="success" onPress={() => setTab('money')} testID="stat-admin-revenue" />
              <StatTile label="Unlock revenue" value={formatCurrency(stats.unlockRevenue)} icon={Wallet} tone="success" hint={`${formatCurrency(avgUnlock)} per unlock`} />
              <StatTile label="Commission" value={formatCurrency(stats.commissionRevenue)} icon={Percent} tone="success" />
              <StatTile label="Unlocks" value={stats.totalUnlocks} icon={Unlock} tone="accent" />
            </Grid>

            {isDesktop ? (
              <View style={styles.columns}>
                <View style={styles.mainCol}>{approvals}</View>
                <View style={styles.sideCol}>{latestActivity}</View>
              </View>
            ) : (
              <>
                {approvals}
                {latestActivity}
              </>
            )}
          </>
        )
      ) : null}

      {tab === 'users' ? (
        <AdminUsersPanel
          reloadKey={reloadKey}
          onChanged={loadOverview}
          onShowTransactions={(u) => {
            setWalletUser({ id: u.id, name: u.name });
            setTab('money');
          }}
        />
      ) : null}

      {tab === 'money' ? (
        <AdminMoneyPanel reloadKey={reloadKey} user={walletUser} onClearUser={() => setWalletUser(null)} />
      ) : null}

      {tab === 'activity' ? <AdminActivityPanel reloadKey={reloadKey} /> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.surface,
    borderWidth: 1, borderColor: theme.colors.border.light, justifyContent: 'center', alignItems: 'center',
  },
  loader: { marginTop: 40 },
  grid: { marginBottom: 12 },
  gridLast: { marginBottom: 28 },
  columns: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  mainCol: { flex: 3, minWidth: 0 },
  sideCol: { flex: 2, minWidth: 0 },
  clip: { overflow: 'hidden' },
  empty: { fontSize: 14, color: theme.colors.text.tertiary },
  pendingRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 12, paddingHorizontal: 16, paddingVertical: 14,
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: theme.colors.border.light },
  pendingText: { flex: 1, minWidth: 0 },
  pendingName: { fontSize: 15, fontWeight: '600', color: theme.colors.text.primary },
  pendingMeta: { fontSize: 13, color: theme.colors.text.secondary, marginTop: 2 },
  approveBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 8, backgroundColor: theme.colors.success,
  },
  approveBtnHover: { backgroundColor: '#047857' },
  approveText: { fontSize: 13, fontWeight: '600', color: '#fff' },
});
