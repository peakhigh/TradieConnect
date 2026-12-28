/**
 * getTradieReportV2 — everything the Insights screen shows for one trade and
 * one area, in one call (docs/tradie-reporting-v2.md §4).
 *
 * Input: {
 *   trade: string,
 *   level: 'pc' | 'state' | 'au',   postcode?: string (pc),  state?: string (state)
 *   window: 'month' | '90d' | 'all',  rankBy: 'money' | 'jobs',  trend?: boolean
 * }
 * Reads only stats docs. Below a threshold (config/reporting) a figure comes
 * back as null with `locked: { need, have }` — never the raw number — so other
 * tradies' activity can't be inferred from tiny samples.
 */
import { https } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { tradeKeyOf } from '../types';
import { postcodeOf } from './facts';
import { Window, WINDOWS, periodsFor, lastMonths, loadConfig, sumDocs, AREA_FIELDS, OWN_FIELDS, stateOfPostcode } from './common';

const db = admin.firestore();
const TREND_MONTHS = 12;

const ratio = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) / 100 : null);
const lockIf = (have: number, need: number) => (have < need ? { need, have } : null);

export function areaSummary(a: Record<string, number>, minJobs: number) {
  const locked = lockIf(a.requestCount, minJobs);
  return {
    jobs: locked ? null : a.requestCount,
    completed: locked ? null : a.completedCount,
    money: locked ? null : a.acceptedValue,
    avgJobValue: locked ? null : ratio(a.acceptedValue, a.completedCount),
    quotesPerJob: locked ? null : ratio(a.quoteCount, a.requestCount),
    unanswered: locked ? null : a.noQuoteExpiredCount,
    locked,
  };
}

/** "If I'd been X% cheaper": the lost jobs within X%, valued at their share of the winning prices. */
export function priceAdvice(o: Record<string, number>) {
  const steps: [number, number][] = [
    [5, o.gapLt5],
    [10, o.gapLt5 + o.gap5to10],
    [20, o.gapLt5 + o.gap5to10 + o.gap10to20],
  ];
  const perJob = o.losses > 0 ? o.missedWinningValue / o.losses : 0;
  return steps.map(([pct, jobs]) => ({ pct, jobs, value: Math.round(jobs * perJob) }));
}

export const getTradieReportV2 = https.onCall(async (request) => {
  if (!request.auth) throw new https.HttpsError('unauthenticated', 'User must be authenticated');
  const uid = request.auth.uid;
  const cfg = await loadConfig();
  if (!cfg.v2Enabled) return { enabled: false };

  const input = request.data || {};
  const trade = String(input.trade || '').trim();
  if (!trade) throw new https.HttpsError('invalid-argument', 'trade is required');
  const tKey = tradeKeyOf(trade);
  const window: Window = WINDOWS.includes(input.window) ? input.window : '90d';
  const rankBy: 'money' | 'jobs' = input.rankBy === 'jobs' ? 'jobs' : 'money';
  const level: 'pc' | 'state' | 'au' = ['pc', 'state', 'au'].includes(input.level) ? input.level : 'pc';
  const periods = periodsFor(window);
  const thresholds = {
    minJobs: cfg.minJobs, minQuotingTradies: cfg.minQuotingTradies, minRankTradies: cfg.minRankTradies, minLosses: cfg.minLosses,
  };

  // ---- State / Australia: area figures only (R5) ----
  if (level !== 'pc') {
    const key = level === 'au' ? 'AU' : String(input.state || '').toUpperCase();
    if (level === 'state' && !key) throw new https.HttpsError('invalid-argument', 'state is required');
    const ids = (ps: string[]) => ps.map((p) => db.collection('regionStats').doc(`${level}-${key}__${tKey}__${p}`));
    const snaps = await db.getAll(...ids(periods));
    const area = sumDocs(snaps.map((s) => s.data()), AREA_FIELDS);
    let trend;
    if (input.trend) {
      const months = lastMonths(TREND_MONTHS).reverse();
      const ts = await db.getAll(...ids(months));
      trend = months.map((m, i) => ({ month: m, areaMoney: Number(ts[i].data()?.acceptedValue) || 0, areaJobs: Number(ts[i].data()?.requestCount) || 0 }));
    }
    return { enabled: true, level, key, trade, window, periods, thresholds, area: areaSummary(area, cfg.minJobs), trend };
  }

  // ---- Postcode: R1 standing, R2 why I lose, R3 trades to learn, R6 trend ----
  const pc = postcodeOf({ postcode: input.postcode });
  if (pc === 'unknown') throw new https.HttpsError('invalid-argument', 'postcode is required');

  const ownIds = (ps: string[]) => ps.map((p) => db.collection('tradieAreaStats').doc(`${uid}__pc-${pc}__${tKey}__${p}`));
  const [areaSnap, ownSnaps, boardSnap, boardsSnap] = await Promise.all([
    // Every trade in the postcode for the window: this trade's area + R3.
    db.collection('suburbTradeStats').where('postcode', '==', pc).where('period', 'in', periods).get(),
    db.getAll(...ownIds(periods)),
    db.collection('leaderboards').doc(`pc-${pc}__${tKey}__${window}`).get(),
    db.collection('leaderboards').where('postcode', '==', pc).where('window', '==', window).get(),
  ]);

  const areaDocs = areaSnap.docs.map((d) => d.data());
  const area = sumDocs(areaDocs.filter((d) => d.tradeKey === tKey), AREA_FIELDS);
  const own = sumDocs(ownSnaps.map((s) => s.data()), OWN_FIELDS);
  const board = boardSnap.data();

  // R1 — my standing.
  const me = {
    unlocks: own.unlocks,
    quotes: own.quotes,
    wins: own.wins,
    winRate: ratio(own.wins, own.quotes),
    wonValue: own.wonValue,
    earned: own.earnedNet,
    refunds: own.refunds,
    shareOfJobs: area.requestCount > 0 ? ratio(own.quotes, area.requestCount) : null,
  };
  const totalTradies = Number(board?.totalTradies) || 0;
  const rankLocked = lockIf(totalTradies, cfg.minRankTradies);
  const position = board ? (rankBy === 'money' ? board.byMoney?.[uid] : board.byJobs?.[uid]) ?? null : null;
  const rank = {
    by: rankBy,
    position: rankLocked ? null : position,
    of: rankLocked ? null : totalTradies,
    median: rankLocked ? null : rankBy === 'money' ? board?.medianMoney ?? null : board?.medianJobs ?? null,
    builtAt: board?.builtAt?.toDate?.()?.toISOString?.() || null,
    locked: rankLocked,
  };
  const quotingTradies = Number(board?.quotingTradies) || 0;
  const avgQuoteLocked = lockIf(quotingTradies, cfg.minQuotingTradies);

  // R2 — why I lose.
  const loseLocked = lockIf(own.losses, cfg.minLosses);
  const lose = {
    losses: own.losses,
    groups: loseLocked ? null : {
      lt5: own.gapLt5, '5to10': own.gap5to10, '10to20': own.gap10to20, gt20: own.gapGt20, cheaperButLost: own.cheaperButLost,
    },
    avgGapPct: loseLocked ? null : ratio(own.gapPctSum, own.gapCount),
    missedValue: loseLocked ? null : own.missedWinningValue,
    advice: loseLocked ? null : priceAdvice(own),
    locked: loseLocked,
  };

  // R3 — trades to learn: every trade in my postcode, busiest per active tradie first.
  const boardsByTrade: Record<string, any> = {};
  boardsSnap.docs.forEach((d) => { boardsByTrade[d.data().tradeKey] = d.data(); });
  const byTrade: Record<string, { trade: string; docs: any[] }> = {};
  for (const d of areaDocs) (byTrade[d.tradeKey] ||= { trade: d.trade, docs: [] }).docs.push(d);
  const learn = Object.entries(byTrade).map(([k, { trade: name, docs }]) => {
    const a = sumDocs(docs, AREA_FIELDS);
    const tradies = Number(boardsByTrade[k]?.quotingTradies) || 0;
    const locked = lockIf(a.requestCount, cfg.minJobs);
    return {
      tradeKey: k,
      trade: name,
      mine: k === tKey,
      jobs: locked ? null : a.requestCount,
      avgJobValue: locked ? null : ratio(a.acceptedValue, a.completedCount),
      unanswered: locked ? null : a.noQuoteExpiredCount,
      jobsPerTradie: locked ? null : Math.round((a.requestCount / Math.max(1, tradies)) * 10) / 10,
      locked,
    };
  }).sort((x, y) => (y.jobsPerTradie ?? -1) - (x.jobsPerTradie ?? -1));

  // R6 — trend, only when asked for.
  let trend;
  if (input.trend) {
    const months = lastMonths(TREND_MONTHS).reverse();
    const [areaMonths, ownMonths] = await Promise.all([
      db.collection('suburbTradeStats').where('postcode', '==', pc).where('tradeKey', '==', tKey).where('period', 'in', months).get(),
      db.getAll(...ownIds(months)),
    ]);
    const areaBy: Record<string, any[]> = {};
    areaMonths.docs.forEach((d) => (areaBy[d.data().period] ||= []).push(d.data()));
    trend = months.map((m, i) => {
      const a = sumDocs(areaBy[m] || [], ['acceptedValue', 'requestCount']);
      const o = ownMonths[i].data() || {};
      return { month: m, areaMoney: a.acceptedValue, areaJobs: a.requestCount, myEarned: Number(o.earnedNet) || 0, myWins: Number(o.wins) || 0 };
    });
  }

  return {
    enabled: true,
    level, postcode: pc, state: stateOfPostcode(pc), trade, window, periods, thresholds,
    area: { ...areaSummary(area, cfg.minJobs), avgQuote: avgQuoteLocked ? null : ratio(area.totalQuotedValue, area.quoteCount), avgQuoteLocked },
    me, rank, lose, learn, trend,
  };
});
