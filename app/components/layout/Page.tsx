import React from 'react';
import { ScrollView, View, StyleSheet, RefreshControl, ViewStyle, StyleProp } from 'react-native';
import { theme } from '../../theme/theme';
import { useResponsive } from '../../hooks/useResponsive';

interface PageProps {
  children: React.ReactNode;
  /** Max content width on large screens. */
  maxWidth?: number;
  /** false for screens that manage their own scrolling (lists, chat). */
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Screen wrapper: page background, responsive gutters and a centred,
 * width-capped content column so wide web viewports don't stretch content
 * edge to edge while phones use the full width.
 */
export function Page({
  children,
  maxWidth = 1280,
  scroll = true,
  refreshing,
  onRefresh,
  contentStyle,
  testID,
}: PageProps) {
  const { gutter, isPhone } = useResponsive();
  const inner = [
    styles.inner,
    { maxWidth, paddingHorizontal: gutter, paddingTop: isPhone ? 16 : 28, paddingBottom: isPhone ? 24 : 40 },
    contentStyle,
  ];

  if (!scroll) {
    return (
      <View style={styles.root} testID={testID}>
        <View style={[inner, styles.fill]}>{children}</View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      testID={testID}
      refreshControl={
        onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined
      }
    >
      <View style={inner}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
  },
  inner: {
    width: '100%',
    alignSelf: 'center',
  },
  fill: {
    flex: 1,
  },
});
