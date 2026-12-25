import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { theme } from '../../theme/theme';

interface SectionProps {
  title: string;
  /** Optional count shown next to the title. */
  count?: number;
  actionLabel?: string;
  onAction?: () => void;
  children: React.ReactNode;
}

/** A titled block of content with an optional "see all" style action. */
export function Section({ title, count, actionLabel, onAction, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
          {count != null ? <Text style={styles.count}>  {count}</Text> : null}
        </Text>
        {actionLabel && onAction ? (
          <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.action}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: 28,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: theme.fontSize.lg,
    fontWeight: '700',
    color: theme.colors.text.primary,
  },
  count: {
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    color: theme.colors.text.tertiary,
  },
  action: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.secondary,
  },
});
