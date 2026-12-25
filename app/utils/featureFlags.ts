/**
 * Feature flags driven by EXPO_PUBLIC_* env vars (set in .env.local).
 *
 * Naming matches the BuildOn project so the same flags behave consistently
 * across the marketplace projects. There is deliberately no "use mocks" flag:
 * the app always talks to Firebase (the emulators locally); sample data comes
 * from the seed scripts only (see .kiro/steering/no-mock-rule.md).
 */
const isTrue = (value: string | undefined) => value === 'true';

export const featureFlags = {
  // Skip phone OTP reCAPTCHA during local testing.
  skipCaptcha: isTrue(process.env.EXPO_PUBLIC_SKIP_CAPTCHA),
  // Pre-fill forms with test data.
  autofill: isTrue(process.env.EXPO_PUBLIC_AUTOFILL),
  // Suppress toast/alert popups (useful for automated tests).
  skipToasts: isTrue(process.env.EXPO_PUBLIC_SKIP_TOASTS),
  // Allow destructive "delete my data" actions in non-prod builds.
  enableDeleteData: isTrue(process.env.EXPO_PUBLIC_ENABLE_DELETE_DATA),
};

export type FeatureFlags = typeof featureFlags;
