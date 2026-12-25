import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../theme/theme';
import type { ShellNavItem } from './AppShell';

interface BottomTabBarProps {
  tabs: ShellNavItem[];
  activeTab: string;
  onTabPress: (route: string) => void;
}

/** Phone bottom tabs (iOS, Android and narrow web), respecting the safe area. */
export default function BottomTabBar({ tabs, activeTab, onTabPress }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const active = activeTab === tab.route;
        const Icon = tab.icon;
        const badge = tab.badge || 0;
        return (
          <Pressable
            key={tab.route}
            style={styles.tab}
            onPress={() => onTabPress(tab.route)}
            testID={`tab-${tab.route}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={badge ? `${tab.label}, ${badge} unread` : tab.label}
          >
            <View style={[styles.pill, active && styles.pillActive]}>
              <Icon size={21} color={active ? theme.colors.primary : theme.colors.text.tertiary} />
              {badge > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border.light,
    paddingTop: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 2,
    minHeight: 48,
  },
  pill: {
    width: 52,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: theme.colors.primaryLight,
  },
  label: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.text.tertiary,
  },
  labelActive: {
    color: theme.colors.primary,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: 6,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: theme.colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: theme.colors.surface,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
});
