import { useWindowDimensions } from 'react-native';

/** Layout breakpoints (dp / CSS px), shared by every screen. */
export const BREAKPOINTS = {
  /** Below this: phone layout (bottom tabs, single column). */
  tablet: 640,
  /** At or above this: sidebar layout on web, multi-column content. */
  desktop: 1024,
  /** At or above this: roomy desktop, up to three/four columns. */
  wide: 1360,
};

export interface Responsive {
  width: number;
  height: number;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isWide: boolean;
  /** Horizontal page gutter for the current width. */
  gutter: number;
  /** Pick a value per breakpoint; falls back to the nearest smaller one. */
  pick: <T>(values: { phone: T; tablet?: T; desktop?: T; wide?: T }) => T;
}

/**
 * Live viewport info. Unlike Dimensions.get() at module load, this re-renders
 * on rotation and browser resize, so layouts stay correct on all platforms.
 */
export function useResponsive(): Responsive {
  const { width, height } = useWindowDimensions();
  const isWide = width >= BREAKPOINTS.wide;
  const isDesktop = width >= BREAKPOINTS.desktop;
  const isTablet = width >= BREAKPOINTS.tablet && !isDesktop;
  const isPhone = width < BREAKPOINTS.tablet;

  const pick = <T,>({ phone, tablet, desktop, wide }: { phone: T; tablet?: T; desktop?: T; wide?: T }): T => {
    if (isWide) return wide ?? desktop ?? tablet ?? phone;
    if (isDesktop) return desktop ?? tablet ?? phone;
    if (isTablet) return tablet ?? phone;
    return phone;
  };

  return {
    width,
    height,
    isPhone,
    isTablet,
    isDesktop,
    isWide,
    gutter: isPhone ? 16 : isDesktop ? 32 : 24,
    pick,
  };
}
