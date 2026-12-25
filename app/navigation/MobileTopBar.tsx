import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Modal, Animated, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Menu, Bell, X, LogOut, Wrench } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { theme } from '../theme/theme';
import { formatCurrency } from '../utils/helpers';
import type { ShellNavItem } from './AppShell';

interface MobileTopBarProps {
  title: string;
  canGoBack: boolean;
  onBack: () => void;
  /** Items not on the bottom tabs (shown in the menu drawer). */
  primaryItems: ShellNavItem[];
  menuItems: ShellNavItem[];
  onNavigate: (route: string) => void;
  roleLabel: string;
}

const DRAWER_MAX = 340;

/** Phone title bar with back, notifications and a right-hand menu drawer. */
export default function MobileTopBar({ title, canGoBack, onBack, primaryItems, menuItems, onNavigate, roleLabel }: MobileTopBarProps) {
  const { user, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(DRAWER_MAX, width * 0.86);
  const [open, setOpen] = useState(false);
  const slide = useRef(new Animated.Value(drawerWidth)).current;

  const notifications = menuItems.find((m) => m.route === 'Notifications');
  const drawerItems = [...primaryItems, ...menuItems];
  const menuBadge = drawerItems.some((m) => (m.badge || 0) > 0);

  useEffect(() => {
    if (open) {
      slide.setValue(drawerWidth);
      Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start();
    }
  }, [open, drawerWidth, slide]);

  const close = (then?: () => void) => {
    Animated.timing(slide, { toValue: drawerWidth, duration: 180, useNativeDriver: true }).start(() => {
      setOpen(false);
      then?.();
    });
  };

  return (
    <View style={styles.bar}>
      {canGoBack ? (
        <Pressable onPress={onBack} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="Back" testID="nav-back" hitSlop={8}>
          <ArrowLeft size={22} color={theme.colors.text.primary} />
        </Pressable>
      ) : (
        <View style={styles.logo}>
          <Wrench size={16} color={theme.colors.primary} />
        </View>
      )}
      <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      {notifications ? (
        <Pressable
          onPress={() => onNavigate('Notifications')}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          testID="nav-Notifications"
          hitSlop={6}
        >
          <Bell size={21} color={theme.colors.text.primary} />
          {(notifications.badge || 0) > 0 ? <View style={styles.dot} /> : null}
        </Pressable>
      ) : null}
      <Pressable onPress={() => setOpen(true)} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="Open menu" testID="nav-menu" hitSlop={6}>
        <Menu size={22} color={theme.colors.text.primary} />
        {menuBadge && !notifications ? <View style={styles.dot} /> : null}
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => close()}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Close menu" />
          <Animated.View
            style={[
              styles.drawer,
              { width: drawerWidth, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12, transform: [{ translateX: slide }] },
            ]}
          >
            <View style={styles.drawerHead}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{user?.firstName?.charAt(0)?.toUpperCase() || 'U'}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.name} numberOfLines={1}>
                  {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Account'}
                </Text>
                <Text style={styles.role} numberOfLines={1}>
                  {roleLabel}
                  {user?.userType === 'tradie' ? ` · ${formatCurrency((user as any)?.walletBalance || 0)}` : ''}
                </Text>
              </View>
              <Pressable onPress={() => close()} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="Close menu" hitSlop={6}>
                <X size={22} color={theme.colors.text.secondary} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.items}>
              {drawerItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Pressable
                    key={item.route}
                    onPress={() => close(() => onNavigate(item.route))}
                    style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                    testID={`menu-${item.route}`}
                  >
                    <Icon size={20} color={theme.colors.primary} />
                    <Text style={styles.itemText}>{item.label}</Text>
                    {(item.badge || 0) > 0 ? (
                      <View style={styles.countBadge}>
                        <Text style={styles.countText}>{(item.badge || 0) > 99 ? '99+' : item.badge}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>

            <Pressable
              onPress={() => close(logout)}
              style={({ pressed }) => [styles.item, styles.logout, pressed && styles.itemPressed]}
              accessibilityRole="button"
              accessibilityLabel="Log out"
              testID="nav-sign-out"
            >
              <LogOut size={20} color={theme.colors.error} />
              <Text style={[styles.itemText, { color: theme.colors.error }]}>Log out</Text>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  logo: {
    width: 32,
    height: 32,
    marginHorizontal: 6,
    borderRadius: 9,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.text.primary,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  dot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: theme.colors.error,
    borderWidth: 2,
    borderColor: theme.colors.surface,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  drawer: {
    height: '100%',
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 12,
  },
  drawerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 8,
    paddingBottom: 16,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  flex: {
    flex: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.text.primary,
  },
  role: {
    fontSize: 13,
    color: theme.colors.text.secondary,
    marginTop: 2,
  },
  items: {
    gap: 2,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 12,
  },
  itemPressed: {
    backgroundColor: theme.colors.surfaceSecondary,
  },
  itemText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  countBadge: {
    minWidth: 24,
    height: 22,
    paddingHorizontal: 7,
    borderRadius: 11,
    backgroundColor: theme.colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  logout: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border.light,
    borderRadius: 0,
    marginTop: 8,
  },
});
