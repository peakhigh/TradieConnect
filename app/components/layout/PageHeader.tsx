import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../../theme/theme';
import { useResponsive } from '../../hooks/useResponsive';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Small label above the title (e.g. "Tradie dashboard"). */
  eyebrow?: string;
  /** Buttons/controls; sit to the right on wide screens, below on phones. */
  actions?: React.ReactNode;
  /**
   * Show the big title on phones too. Off by default: the phone top bar
   * already shows the screen title.
   */
  titleOnPhone?: boolean;
}

export function PageHeader({ title, subtitle, eyebrow, actions, titleOnPhone }: PageHeaderProps) {
  const { isPhone } = useResponsive();
  const showTitle = !isPhone || titleOnPhone;
  if (isPhone && !showTitle && !subtitle && !actions) return null;
  return (
    <View style={[styles.row, isPhone && styles.stack]}>
      <View style={styles.text}>
        {eyebrow && showTitle ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        {showTitle ? (
          <Text style={[styles.title, isPhone && styles.titlePhone]} accessibilityRole="header">
            {title}
          </Text>
        ) : null}
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {actions ? <View style={[styles.actions, isPhone && styles.actionsPhone]}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 24,
  },
  stack: {
    flexDirection: 'column',
    alignItems: 'stretch',
    marginBottom: 20,
    gap: 12,
  },
  text: {
    flexShrink: 1,
  },
  eyebrow: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: theme.colors.secondary,
    marginBottom: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: theme.colors.text.primary,
    letterSpacing: -0.4,
  },
  titlePhone: {
    fontSize: 24,
  },
  subtitle: {
    marginTop: 4,
    fontSize: theme.fontSize.md,
    color: theme.colors.text.secondary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  actionsPhone: {
    justifyContent: 'flex-start',
  },
});
