import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { theme } from '../../theme/theme';
import { useResponsive } from '../../hooks/useResponsive';

export interface AdminTab<K extends string> {
  key: K;
  label: string;
  icon?: LucideIcon;
  /** Optional count shown after the label (e.g. pending approvals). */
  count?: number;
}

interface AdminTabsProps<K extends string> {
  tabs: AdminTab<K>[];
  active: K;
  onChange: (key: K) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Segmented tab bar for the admin area. On phones the tabs share the width
 * equally and drop their icons so all of them stay visible; the row still
 * scrolls sideways if the labels can't fit. Test IDs: `admin-tab-<key>`.
 */
export function AdminTabs<K extends string>({ tabs, active, onChange, style }: AdminTabsProps<K>) {
  const { isPhone } = useResponsive();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.scroll, style]}
      contentContainerStyle={[styles.row, isPhone && styles.rowPhone]}
      accessibilityRole="tablist"
    >
      {tabs.map((t) => {
        const selected = t.key === active;
        const Icon = isPhone ? undefined : t.icon;
        return (
          <Pressable
            key={t.key}
            testID={`admin-tab-${t.key}`}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={t.label}
            onPress={() => onChange(t.key)}
            style={({ hovered }: any) => [
              styles.tab,
              isPhone && styles.tabPhone,
              selected && styles.tabActive,
              hovered && !selected && styles.tabHover,
            ]}
          >
            {Icon ? <Icon size={16} color={selected ? '#FFFFFF' : theme.colors.text.secondary} /> : null}
            <Text style={[styles.label, selected && styles.labelActive]}>{t.label}</Text>
            {t.count ? (
              <View style={[styles.count, selected && styles.countActive]}>
                <Text style={[styles.countText, selected && styles.countTextActive]}>{t.count}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    marginBottom: 24,
  },
  row: {
    flexDirection: 'row',
    gap: 6,
    padding: 4,
    borderRadius: 14,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  rowPhone: {
    flexGrow: 1,
    gap: 2,
  },
  tabPhone: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  tabActive: {
    backgroundColor: theme.colors.primary,
  },
  tabHover: {
    backgroundColor: theme.colors.surface,
  },
  label: {
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.text.secondary,
  },
  labelActive: {
    color: '#FFFFFF',
  },
  count: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: theme.colors.warningLight,
    alignItems: 'center',
  },
  countActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  countTextActive: {
    color: '#FFFFFF',
  },
});
