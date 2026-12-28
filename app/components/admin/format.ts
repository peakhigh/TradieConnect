import type { Tone } from '../layout';
import { formatMobileNumber, formatTimeAgo } from '../../utils/helpers';

/** "12 Dec 2026", or an em dash when missing. */
export function shortDate(ms: number | null | undefined): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "5m ago" for recent events, the date after a week. */
export function whenLabel(ms: number | null | undefined): string {
  if (!ms) return '—';
  if (Date.now() - ms > 7 * 24 * 3600 * 1000) return shortDate(ms);
  return formatTimeAgo(new Date(ms));
}

export function phoneLabel(phone: string | null | undefined): string {
  if (!phone) return 'No phone';
  return formatMobileNumber(phone) || phone;
}

export const TXN_LABELS: Record<string, string> = {
  recharge: 'Top-up',
  unlock: 'Unlock',
  refund: 'Refund',
  earning: 'Earning',
  commission: 'Commission',
  bonus: 'Bonus',
};

export function txnTone(type: string): Tone {
  switch (type) {
    case 'recharge':
    case 'bonus':
      return 'info';
    case 'earning':
      return 'success';
    case 'refund':
      return 'warning';
    case 'commission':
      return 'brand';
    case 'unlock':
      return 'accent';
    default:
      return 'neutral';
  }
}

export function userTypeTone(type: string): Tone {
  return type === 'tradie' ? 'info' : type === 'admin' ? 'brand' : 'neutral';
}
