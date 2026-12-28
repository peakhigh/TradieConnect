import * as admin from 'firebase-admin';
import { monthKey } from './facts';

/** Report windows the tradie can pick. */
export type Window = 'month' | '90d' | 'all';
export const WINDOWS: Window[] = ['month', '90d', 'all'];

/** The doc periods a window sums: this month · this month + 2 before · all time. */
export function periodsFor(window: Window, now = new Date()): string[] {
  if (window === 'all') return ['all'];
  if (window === 'month') return [monthKey(now)];
  return lastMonths(3, now);
}

/** The last n month keys, newest first, in Sydney time. */
export function lastMonths(n: number, now = new Date()): string[] {
  const out: string[] = [];
  const [y, m] = monthKey(now).split('-').map(Number);
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(y, m - 1 - i, 15));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

/**
 * State for an Australian postcode, from Australia Post's fixed ranges.
 * null when it can't be placed.
 */
export function stateOfPostcode(postcode?: string | null): string | null {
  const n = Number(String(postcode || '').trim());
  if (!Number.isInteger(n) || n <= 0) return null;
  if ((n >= 200 && n <= 299) || (n >= 2600 && n <= 2618) || (n >= 2900 && n <= 2920)) return 'ACT';
  if ((n >= 1000 && n <= 2599) || (n >= 2619 && n <= 2899) || (n >= 2921 && n <= 2999)) return 'NSW';
  if ((n >= 3000 && n <= 3999) || (n >= 8000 && n <= 8999)) return 'VIC';
  if ((n >= 4000 && n <= 4999) || (n >= 9000 && n <= 9999)) return 'QLD';
  if (n >= 5000 && n <= 5999) return 'SA';
  if (n >= 6000 && n <= 6999) return 'WA';
  if (n >= 7000 && n <= 7999) return 'TAS';
  if (n >= 800 && n <= 999) return 'NT';
  return null;
}

/** Tunable without a code change: Firestore doc config/reporting. */
export interface ReportingConfig {
  v2Enabled: boolean;
  minJobs: number;            // area money, job counts, average job value
  minQuotingTradies: number;  // average quote, competition
  minRankTradies: number;     // rank
  minLosses: number;          // price-gap advice
}
export const DEFAULT_CONFIG: ReportingConfig = {
  v2Enabled: false,
  minJobs: 5,
  minQuotingTradies: 3,
  minRankTradies: 3,
  minLosses: 3,
};

export async function loadConfig(): Promise<ReportingConfig> {
  const snap = await admin.firestore().collection('config').doc('reporting').get();
  return { ...DEFAULT_CONFIG, ...(snap.data() || {}) } as ReportingConfig;
}

/** Sum numeric fields across docs. */
export function sumDocs(docs: (Record<string, any> | undefined | null)[], fields: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const f of fields) out[f] = 0;
  for (const d of docs) {
    if (!d) continue;
    for (const f of fields) out[f] += Number(d[f]) || 0;
  }
  for (const f of fields) out[f] = Math.round(out[f] * 100) / 100;
  return out;
}

export const AREA_FIELDS = [
  'requestCount', 'completedCount', 'acceptedValue', 'quoteCount', 'unlockCount', 'totalQuotedValue', 'noQuoteExpiredCount',
];
export const OWN_FIELDS = [
  'unlocks', 'quotes', 'quotedValue', 'wins', 'wonValue', 'completed', 'earnedNet', 'losses', 'lostQuotedValue',
  'missedWinningValue', 'gapLt5', 'gap5to10', 'gap10to20', 'gapGt20', 'cheaperButLost', 'gapPctSum', 'gapCount',
  'refunds', 'refundedValue',
];
