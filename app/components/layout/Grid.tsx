import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';

interface GridProps {
  children: React.ReactNode;
  /** Columns per breakpoint; missing breakpoints inherit the smaller one. */
  columns?: { phone?: number; tablet?: number; desktop?: number; wide?: number };
  gap?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Responsive grid built from flex-wrap (works the same on iOS, Android and
 * web): one column on phones, more as the viewport widens.
 */
export function Grid({ children, columns = {}, gap = 16, style }: GridProps) {
  const { pick } = useResponsive();
  const cols = pick({
    phone: columns.phone ?? 1,
    tablet: columns.tablet,
    desktop: columns.desktop,
    wide: columns.wide,
  });
  const items = React.Children.toArray(children).filter(Boolean);

  return (
    <View style={[styles.grid, { marginHorizontal: -gap / 2, rowGap: gap }, style]}>
      {items.map((child, i) => (
        <View key={(child as any).key ?? i} style={{ width: `${100 / cols}%`, paddingHorizontal: gap / 2 }}>
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
  },
});
