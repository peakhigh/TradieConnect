import { palette } from '../../theme/palette';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'accent' | 'brand';

/** Foreground/background pairs for badges, icons and stat tiles. */
export const toneColors: Record<Tone, { fg: string; bg: string }> = {
  neutral: { fg: palette.textSecondary, bg: palette.surfaceSecondary },
  info: { fg: palette.secondary, bg: palette.secondaryLight },
  success: { fg: palette.success, bg: palette.successLight },
  warning: { fg: '#B45309', bg: palette.warningLight },
  danger: { fg: palette.error, bg: palette.errorLight },
  accent: { fg: '#B45309', bg: palette.accentLight },
  brand: { fg: palette.primary, bg: palette.primaryLight },
};

/** Tone for a service-request / quote status. */
export function statusTone(status?: string): Tone {
  switch (status) {
    case 'new':
    case 'unlocked':
      return 'info';
    case 'quoted':
    case 'pending':
      return 'warning';
    case 'assigned':
    case 'accepted':
      return 'brand';
    case 'completed':
      return 'success';
    case 'cancelled':
    case 'rejected':
    case 'withdrawn':
    case 'expired':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function urgencyTone(urgency?: string): Tone {
  return urgency === 'high' || urgency === 'urgent' ? 'danger' : urgency === 'medium' ? 'warning' : 'success';
}
