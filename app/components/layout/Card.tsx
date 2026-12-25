import React from 'react';
import { View, Pressable, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { theme } from '../../theme/theme';

interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  padding?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

/** White surface with a hairline border; pressable when onPress is set. */
export function Card({ children, onPress, padding = 20, style, accessibilityLabel, testID }: CardProps) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={({ pressed, hovered }: any) => [
          styles.card,
          { padding },
          hovered && styles.hovered,
          pressed && styles.pressed,
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View style={[styles.card, { padding }, style]} testID={testID}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
    ...theme.shadows.xs,
  },
  hovered: {
    borderColor: theme.colors.border.medium,
    ...theme.shadows.sm,
  },
  pressed: {
    opacity: 0.92,
  },
});
