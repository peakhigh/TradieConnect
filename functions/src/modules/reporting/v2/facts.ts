/**
 * Reporting v2 — what ONE job contributes to the stats docs.
 *
 * Pure functions (no Firestore). `jobFacts` turns a job and its quotes into a
 * set of counter contributions, keyed by the stats doc they belong to. The sync
 * step (sync.ts) stores the last contribution per job and applies only the
 * difference, so every event (unlock, quote, edit, withdraw, hire, complete,
 * refund, expire, delete) is handled by the same code and can't drift.
 *
 * Docs written (see docs/tradie-reporting-v2.md §3):
 *   tradieAreaStats/{tradieId}__pc-{postcode}__{tradeKey}__{YYYY-MM | all}
 *   suburbTradeStats/{suburbKey}__{tradeKey}__{YYYY-MM}   (monthly buckets;
 *     the `all` docs stay with applyRollupDelta + the nightly reconcile, except
 *     noQuoteExpiredCount, which only this code maintains)
 */
import { suburbKeyOf, tradeKeyOf } from '../types';
import { COMMISSION_RATE } from '../../requests/commission';

export type Counts = Record<string, number>;
export interface Target {
  col: 'tradieAreaStats' | 'suburbTradeStats';
  id: string;
  base: Record<string, string>;
  counts: Counts;
}
/** key = `${col}|${id}` */
export type Contrib = Record<string, Target>;

export interface QuoteIn {
  id: string;
  data: Record<string, any>;
}

const QUOTED = new Set(['quoted', 'accepted', 'rejected']);
const TIME_ZONE = 'Australia/Sydney';
const monthFmt = new Intl.DateTimeFormat('en-AU', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit' });

const toDate = (v: any): Date | null => {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v === 'string' || typeof v === 'number') {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof v._seconds === 'number') return new Date(v._seconds * 1000);
  return null;
};

/** 'YYYY-MM' in Sydney time. */
export function monthKey(d: Date): string {
  const parts = monthFmt.formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  return `${y}-${m}`;
}

/** Month of the first timestamp that is set, else null. */
const monthOf = (...vals: any[]): string | null => {
  for (const v of vals) {
    const d = toDate(v);
    if (d) return monthKey(d);
  }
  return null;
};

const round2 = (n: number) => Math.round(n * 100) / 100;
export const netOf = (value: number) => round2(value - round2(value * COMMISSION_RATE));

export function postcodeOf(req: Record<string, any>): string {
  const pc = String(req.postcode || '').trim();
  return /^\d{3,4}$/.test(pc) ? pc.padStart(4, '0') : 'unknown';
}

/** Price-gap bucket for a lost quote; `null` when I was cheaper (or equal). */
export function gapBucket(myPrice: number, winPrice: number): { field: string; pct: number } | null {
  if (!(winPrice > 0) || myPrice <= winPrice) return null;
  const pct = ((myPrice - winPrice) / winPrice) * 100;
  const field = pct < 5 ? 'gapLt5' : pct < 10 ? 'gap5to10' : pct < 20 ? 'gap10to20' : 'gapGt20';
  return { field, pct: Math.round(pct * 10) / 10 };
}

export function jobFacts(req: Record<string, any> | null, quotes: QuoteIn[]): Contrib {
  const out: Contrib = {};
  if (!req) return out;

  const pc = postcodeOf(req);
  const sKey = suburbKeyOf(req.suburb, req.postcode);
  const trades: string[] = Array.isArray(req.trades) && req.trades.length ? req.trades : ['unknown'];
  const accepted = quotes.find((q) => q.data.status === 'accepted');
  const winPrice = Number(accepted?.data.totalPrice) || 0;
  const acceptMonth = accepted ? monthOf(accepted.data.acceptedAt, req.updatedAt) : null;
  const completed = req.status === 'completed';
  const completeMonth = completed ? monthOf(req.completedAt, req.updatedAt) : null;
  const jobValue = Number(req.finalPrice) || winPrice;
  const anyQuoted = quotes.some((q) => QUOTED.has(q.data.status));

  const add = (col: Target['col'], id: string, base: Record<string, string>, field: string, n: number) => {
    if (!n) return;
    const key = `${col}|${id}`;
    const t = out[key] || (out[key] = { col, id, base, counts: {} });
    t.counts[field] = round2((t.counts[field] || 0) + n);
  };

  for (const trade of trades) {
    const tKey = tradeKeyOf(trade);

    // --- Area, monthly buckets ---
    const area = (month: string | null, field: string, n: number) => {
      if (!month) return;
      add('suburbTradeStats', `${sKey}__${tKey}__${month}`, {
        suburbKey: sKey, suburb: req.suburb || pc, postcode: pc, state: req.state || '',
        tradeKey: tKey, trade, period: month,
      }, field, n);
    };
    area(monthOf(req.createdAt), 'requestCount', 1);
    if (completed) {
      area(completeMonth, 'completedCount', 1);
      area(completeMonth, 'acceptedValue', jobValue);
    }
    if (req.status === 'expired' && !anyQuoted) {
      const m = monthOf(req.expiredAt, req.updatedAt);
      area(m, 'noQuoteExpiredCount', 1);
      // Also on the all-time doc: the nightly reconcile doesn't own this field.
      add('suburbTradeStats', `${sKey}__${tKey}__all`, {}, 'noQuoteExpiredCount', 1);
    }

    for (const q of quotes) {
      const d = q.data;
      const tradieId: string | undefined = d.tradieId;
      const price = Number(d.totalPrice) || 0;
      const unlockMonth = monthOf(d.unlockedAt, d.createdAt);
      const quoteMonth = monthOf(d.quotedAt, d.createdAt);
      const isQuoted = QUOTED.has(d.status);

      area(unlockMonth, 'unlockCount', 1);
      if (isQuoted) {
        area(quoteMonth, 'quoteCount', 1);
        area(quoteMonth, 'totalQuotedValue', price);
      }
      if (!tradieId) continue;

      // --- Tradie × postcode × trade, for the month and all time ---
      const mine = (month: string | null, field: string, n: number) => {
        if (!month) return;
        for (const period of [month, 'all']) {
          add('tradieAreaStats', `${tradieId}__pc-${pc}__${tKey}__${period}`, {
            tradieId, postcode: pc, tradeKey: tKey, trade, period,
          }, field, n);
        }
      };
      mine(unlockMonth, 'unlocks', 1);
      if (isQuoted) {
        mine(quoteMonth, 'quotes', 1);
        mine(quoteMonth, 'quotedValue', price);
      }
      if (d.status === 'accepted') {
        mine(acceptMonth, 'wins', 1);
        mine(acceptMonth, 'wonValue', price);
        if (completed) {
          mine(completeMonth, 'completed', 1);
          mine(completeMonth, 'earnedNet', netOf(jobValue));
        }
      }
      // Lost to another tradie: only when someone else was hired.
      if (d.status === 'rejected' && accepted && accepted.data.tradieId !== tradieId) {
        mine(acceptMonth, 'losses', 1);
        mine(acceptMonth, 'lostQuotedValue', price);
        mine(acceptMonth, 'missedWinningValue', winPrice);
        const gap = gapBucket(price, winPrice);
        if (gap) {
          mine(acceptMonth, gap.field, 1);
          mine(acceptMonth, 'gapPctSum', gap.pct);
          mine(acceptMonth, 'gapCount', 1);
        } else if (winPrice > 0) {
          mine(acceptMonth, 'cheaperButLost', 1);
        }
      }
      if (d.refundedAt) {
        const m = monthOf(d.refundedAt);
        mine(m, 'refunds', 1);
        mine(m, 'refundedValue', Number(d.unlockAmount) || 0.5);
      }
    }
  }
  return out;
}

/** Only the counts, for storing on the facts doc. */
export function countsOnly(c: Contrib): Record<string, Counts> {
  const out: Record<string, Counts> = {};
  for (const [k, t] of Object.entries(c)) out[k] = t.counts;
  return out;
}

/** next − prev, per doc and field; zero deltas dropped. */
export function diffContrib(prev: Record<string, Counts>, next: Contrib): { key: string; target: Target | null; delta: Counts }[] {
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  const out: { key: string; target: Target | null; delta: Counts }[] = [];
  for (const key of keys) {
    const a = prev[key] || {};
    const b = next[key]?.counts || {};
    const delta: Counts = {};
    for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const dv = round2((b[f] || 0) - (a[f] || 0));
      if (dv !== 0) delta[f] = dv;
    }
    if (Object.keys(delta).length) out.push({ key, target: next[key] || null, delta });
  }
  return out;
}
