import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { theme } from '../../theme/theme';
import { Card } from '../../components/layout';
import { useResponsive } from '../../hooks/useResponsive';
import { useAlert } from '../../components/UI/AlertProvider';
import { FilterChips, ChipOption } from '../../components/admin/FilterChips';
import { UserListItem, UserListHeader } from '../../components/admin/UserListItem';
import { ConfirmStatusModal } from '../../components/admin/ConfirmStatusModal';
import { ListFooter } from '../../components/admin/ListFooter';
import { listUsers, setUserStatus } from '../../services/adminService';
import type { AdminUserRow, AdminUserStatus, AdminUserType } from '../../types';

const PAGE = 25;

const TYPE_OPTIONS: ChipOption<AdminUserType>[] = [
  { value: null, label: 'All' },
  { value: 'customer', label: 'Customers' },
  { value: 'tradie', label: 'Tradies' },
  { value: 'admin', label: 'Admins' },
];

const STATUS_OPTIONS: ChipOption<AdminUserStatus>[] = [
  { value: null, label: 'Any status' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
];

interface AdminUsersPanelProps {
  /** Bumped by the page's refresh button. */
  reloadKey: number;
  /** Opens the Money tab filtered to this user. */
  onShowTransactions: (user: AdminUserRow) => void;
  /** Called after a status change so totals elsewhere can refresh. */
  onChanged?: () => void;
}

/** All users: search by name or phone, filter by type and status, suspend. */
export default function AdminUsersPanel({ reloadKey, onShowTransactions, onChanged }: AdminUsersPanelProps) {
  const { isDesktop } = useResponsive();
  const { showAlert } = useAlert();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [userType, setUserType] = useState<AdminUserType | null>(null);
  const [status, setStatus] = useState<AdminUserStatus | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [scanned, setScanned] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; name: string; suspend: boolean } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Ignore responses from an older search/filter.
  const requestId = useRef(0);

  // Search as you type (short debounce).
  useEffect(() => {
    const t = setTimeout(() => setSearch(input.trim()), 350);
    return () => clearTimeout(t);
  }, [input]);

  const loadFirst = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const page = await listUsers({ search, userType, status, limit: PAGE });
      if (id !== requestId.current) return;
      setUsers(page.users);
      setCursor(page.nextCursor);
      setScanned(page.scanned);
    } catch (e: any) {
      if (id !== requestId.current) return;
      setUsers([]);
      setCursor(null);
      setError(e?.message || 'Could not load users');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [search, userType, status]);

  useEffect(() => { loadFirst(); }, [loadFirst, reloadKey]);

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    const id = requestId.current;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await listUsers({ search, userType, status, cursor, limit: PAGE });
      if (id !== requestId.current) return;
      setUsers((prev) => {
        const seen = new Set(prev.map((u) => u.id));
        return [...prev, ...page.users.filter((u) => !seen.has(u.id))];
      });
      setCursor(page.nextCursor);
      setScanned((n) => n + page.scanned);
    } catch (e: any) {
      if (id === requestId.current) setError(e?.message || 'Could not load more users');
    } finally {
      setLoadingMore(false);
    }
  };

  const applyStatus = async () => {
    if (!confirm) return;
    const target = confirm;
    const next: AdminUserStatus = target.suspend ? 'suspended' : 'active';
    setBusyId(target.id);
    try {
      await setUserStatus(target.id, next);
      setUsers((prev) =>
        prev
          .map((u) => (u.id === target.id ? { ...u, status: next } : u))
          // Drop it if it no longer matches the status filter.
          .filter((u) => !status || u.status === status)
      );
      setConfirm(null);
      onChanged?.();
    } catch (e: any) {
      setConfirm(null);
      showAlert('Error', e?.message || 'Action failed', undefined, { tone: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const nameSearch = !!search && !/^\+?[\d\s()-]{3,}$/.test(search);
  const filtered = !!search || !!userType || !!status;

  return (
    <View>
      {/* Search + filters */}
      <View style={[styles.controls, isDesktop && styles.controlsWide]}>
        <View style={[styles.searchBox, isDesktop && styles.searchBoxWide]}>
          <Search size={18} color={theme.colors.text.tertiary} />
          <TextInput
            testID="input-admin-user-search"
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => setSearch(input.trim())}
            placeholder="Search name or phone"
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search users by name or phone"
          />
          {input ? (
            <Pressable
              testID="btn-admin-user-search-clear"
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setInput('')}
              hitSlop={8}
            >
              <X size={18} color={theme.colors.text.tertiary} />
            </Pressable>
          ) : null}
        </View>
        <View style={styles.chipGroups}>
          <FilterChips label="User type" options={TYPE_OPTIONS} value={userType} onChange={setUserType} testIDPrefix="chip-user-type" />
          <FilterChips label="Status" options={STATUS_OPTIONS} value={status} onChange={setStatus} testIDPrefix="chip-user-status" />
        </View>
      </View>

      <Card padding={0} style={styles.listCard}>
        {isDesktop && users.length > 0 ? <View style={styles.headPad}><UserListHeader /></View> : null}
        {loading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
        ) : users.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{error ? 'Something went wrong' : 'No users found'}</Text>
            <Text style={styles.emptyText}>
              {error
                ? error
                : cursor
                  ? `No match in the newest ${scanned} users yet.`
                  : filtered ? 'Try another name, number or filter.' : 'Nobody has signed up yet.'}
            </Text>
          </View>
        ) : (
          users.map((u) => (
            <UserListItem
              key={u.id}
              user={u}
              wide={isDesktop}
              busy={busyId === u.id}
              onToggleStatus={(row) => setConfirm({ id: row.id, name: row.name, suspend: row.status !== 'suspended' })}
              onShowTransactions={onShowTransactions}
            />
          ))
        )}
      </Card>

      {!loading ? (
        <ListFooter
          hasMore={!!cursor}
          loadingMore={loadingMore}
          onMore={loadMore}
          moreLabel={nameSearch ? 'Search further back' : 'Show more'}
          endText={users.length > 0 ? `${users.length} user${users.length === 1 ? '' : 's'}` : undefined}
          error={users.length > 0 ? error : null}
          testID="btn-admin-users-more"
        />
      ) : null}

      <ConfirmStatusModal
        target={confirm}
        busy={!!busyId}
        onCancel={() => setConfirm(null)}
        onConfirm={applyStatus}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  controls: {
    gap: 12,
    marginBottom: 16,
  },
  controlsWide: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
    backgroundColor: theme.colors.surface,
  },
  searchBoxWide: {
    width: 340,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
    color: theme.colors.text.primary,
  },
  chipGroups: {
    gap: 8,
    flexShrink: 1,
  },
  listCard: {
    overflow: 'hidden',
  },
  headPad: {
    paddingTop: 14,
  },
  loader: {
    paddingVertical: 48,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.text.primary,
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 14,
    color: theme.colors.text.secondary,
    textAlign: 'center',
  },
});
