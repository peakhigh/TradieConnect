import React from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Wrench, LogOut } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { theme } from '../theme/theme';
import { formatCurrency } from '../utils/helpers';
import type { ShellNavItem } from './AppShell';

interface SideNavProps {
  primary: ShellNavItem[];
  secondary: ShellNavItem[];
  activeRoute: string;
  onNavigate: (route: string) => void;
  roleLabel: string;
  /** Icon rail for tablet widths. */
  compact?: boolean;
}

/** Navy sidebar (desktop) / icon rail (tablet) for the signed-in app. */
export default function SideNav({ primary, secondary, activeRoute, onNavigate, roleLabel, compact }: SideNavProps) {
  const { user, logout } = useAuth();
  const isTradie = user?.userType === 'tradie';
  const initial = user?.firstName?.charAt(0)?.toUpperCase() || 'U';

  const renderItem = (item: ShellNavItem) => {
    const active = activeRoute === item.route;
    const Icon = item.icon;
    const badge = item.badge || 0;
    return (
      <Pressable
        key={item.route}
        onPress={() => onNavigate(item.route)}
        testID={`nav-${item.route}`}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel={item.label}
        style={({ hovered }: any) => [
          styles.item,
          compact && styles.itemCompact,
          hovered && !active && styles.itemHover,
          active && styles.itemActive,
        ]}
      >
        <View>
          <Icon size={20} color={active ? '#FFFFFF' : theme.colors.sidebar.text} />
          {compact && badge > 0 ? <View style={styles.dot} /> : null}
        </View>
        {compact ? (
          <Text style={[styles.railLabel, active && styles.labelActive]} numberOfLines={1}>
            {item.label}
          </Text>
        ) : (
          <>
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
              {item.label}
            </Text>
            {badge > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
              </View>
            ) : null}
          </>
        )}
      </Pressable>
    );
  };

  return (
    <View style={[styles.sidebar, compact && styles.sidebarCompact]}>
      <View style={[styles.brand, compact && styles.brandCompact]}>
        <View style={styles.logo}>
          <Wrench size={18} color={theme.colors.primary} />
        </View>
        {!compact && (
          <View>
            <Text style={styles.brandText}>TradieConnect</Text>
            <Text style={styles.role}>{roleLabel}</Text>
          </View>
        )}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.menu} showsVerticalScrollIndicator={false}>
        {primary.map(renderItem)}
        {secondary.length > 0 && <View style={styles.divider} />}
        {secondary.map(renderItem)}
      </ScrollView>

      <View style={[styles.footer, compact && styles.footerCompact]}>
        {!compact && (
          <View style={styles.user}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
            <View style={styles.userText}>
              <Text style={styles.userName} numberOfLines={1}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Account'}
              </Text>
              {isTradie ? (
                <Text style={styles.wallet} numberOfLines={1}>
                  Wallet {formatCurrency((user as any)?.walletBalance || 0)}
                </Text>
              ) : null}
            </View>
          </View>
        )}
        <Pressable
          onPress={logout}
          testID="nav-sign-out"
          accessibilityRole="button"
          accessibilityLabel="Log out"
          style={({ hovered }: any) => [styles.logout, compact && styles.itemCompact, hovered && styles.itemHover]}
        >
          <LogOut size={18} color="#FCA5A5" />
          {compact ? <Text style={[styles.railLabel, styles.logoutText]}>Log out</Text> : <Text style={styles.logoutText}>Log out</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 248,
    backgroundColor: theme.colors.sidebar.bg,
    paddingVertical: 20,
  },
  sidebarCompact: {
    width: 84,
    paddingVertical: 16,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  brandCompact: {
    justifyContent: 'center',
    paddingHorizontal: 0,
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  role: {
    color: theme.colors.sidebar.text,
    fontSize: 12,
    marginTop: 1,
  },
  scroll: {
    flex: 1,
  },
  menu: {
    paddingHorizontal: 12,
    gap: 2,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  itemCompact: {
    flexDirection: 'column',
    gap: 4,
    paddingHorizontal: 4,
    paddingVertical: 10,
  },
  itemHover: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  itemActive: {
    backgroundColor: theme.colors.sidebar.accent,
  },
  label: {
    flex: 1,
    color: theme.colors.sidebar.text,
    fontSize: 15,
    fontWeight: '600',
  },
  railLabel: {
    color: theme.colors.sidebar.text,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  labelActive: {
    color: '#FFFFFF',
  },
  badge: {
    minWidth: 22,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: theme.colors.primaryDark,
    fontSize: 11,
    fontWeight: '800',
  },
  dot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.accent,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.sidebar.border,
    marginVertical: 12,
    marginHorizontal: 8,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.sidebar.border,
    paddingTop: 16,
    paddingHorizontal: 12,
    gap: 8,
  },
  footerCompact: {
    paddingHorizontal: 8,
  },
  user: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  userText: {
    flex: 1,
  },
  userName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  wallet: {
    color: theme.colors.sidebar.text,
    fontSize: 12,
    marginTop: 2,
  },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  logoutText: {
    color: '#FCA5A5',
    fontSize: 14,
    fontWeight: '600',
  },
});
