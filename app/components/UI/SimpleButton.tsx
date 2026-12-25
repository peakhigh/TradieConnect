import React from 'react';
import { Pressable, Text, ActivityIndicator, ViewStyle, TextStyle, View, StyleProp } from 'react-native';
import { theme } from '../../theme/theme';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  /** Stable id for E2E; falls back to a slug of the title. */
  testID?: string;
}

const VARIANTS: Record<Variant, { bg: string; bgHover: string; fg: string; border?: string }> = {
  primary: { bg: theme.colors.primary, bgHover: theme.colors.primaryDark, fg: '#FFFFFF' },
  secondary: { bg: theme.colors.secondary, bgHover: '#155E75', fg: '#FFFFFF' },
  success: { bg: theme.colors.success, bgHover: '#047857', fg: '#FFFFFF' },
  danger: { bg: theme.colors.error, bgHover: '#B91C1C', fg: '#FFFFFF' },
  outline: { bg: theme.colors.surface, bgHover: theme.colors.surfaceSecondary, fg: theme.colors.primary, border: theme.colors.border.medium },
  ghost: { bg: 'transparent', bgHover: theme.colors.surfaceSecondary, fg: theme.colors.primary },
};

const SIZES = {
  small: { minHeight: 36, paddingHorizontal: 14, fontSize: 14 },
  medium: { minHeight: 44, paddingHorizontal: 18, fontSize: 15 },
  large: { minHeight: 52, paddingHorizontal: 24, fontSize: 16 },
};

/** Solid brand-coloured button used across the app (no gradients). */
export const SimpleButton: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  style,
  textStyle,
  fullWidth = false,
  leftIcon,
  testID,
}) => {
  const _tid = testID || `btn-${(title||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}`;
  const v = VARIANTS[variant];
  const s = SIZES[size];
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      testID={_tid}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      accessibilityLabel={title}
      style={({ pressed, hovered }: any) => [
        {
          minHeight: s.minHeight,
          paddingHorizontal: s.paddingHorizontal,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: hovered || pressed ? v.bgHover : v.bg,
          borderWidth: v.border ? 1 : 0,
          borderColor: v.border,
          opacity: inactive ? theme.opacity.disabled : pressed ? 0.9 : 1,
        } as ViewStyle,
        fullWidth && { width: '100%' as const },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} size="small" />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {leftIcon}
          <Text style={[{ color: v.fg, fontSize: s.fontSize, fontWeight: '700', textAlign: 'center' }, textStyle]}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
};
