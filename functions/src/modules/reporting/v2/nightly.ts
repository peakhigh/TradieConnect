/**
 * Reporting v2 — nightly build of the docs that span many tradies or postcodes:
 *
 *   leaderboards/pc-{postcode}__{tradeKey}__{month|90d|all}
 *     ranks per postcode × trade, by money (value of jobs won) and by jobs won.
 *     Holds ranks and summary values only; no names or other tradies' figures
 *     are ever returned to a tradie.
 *
 *   regionStats/{state-XXX|au-AU}__{tradeKey}__{YYYY-MM|all}
 *     area totals for each state and Australia, summed from the postcode docs.
 *     (City/region level waits for the postcode → region table, §8 of the spec.)
 *
 * Built nightly, not per event, so busy state / AU docs never hit Firestore's
 * per-document write limit. Reads only the stats docs, never jobs or quotes.
 */
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { https } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { WINDOWS, Window, periodsFor, lastMonths, stateOfPostcode, sumDocs, AREA_FIELDS } from './common';

const db = admin.firestore();
const TREND_MONTHS = 12;

/** Dense ranks, highest first; only entries with a value > 0 are ranked. */
export function rankOf(values: Record<string, number>): Record<string, number> {
  const sorted = Object.entries(values).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const ranks: Record<string, number> = {};
  let rank = 0;
  let last: number | null = null;
  for (const [id, v] of sorted) {
    if (v !== last) { rank += 1; last = v; }
    ranks[id] = rank;
  }
  return ranks;
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round(((s[mid - 1] + s[mid]) / 2) * 100) / 100;
};

/** Leaderboard doc for one postcode × trade × window, from each tradie's summed docs. */
export function buildLeaderboard(perTradie: Record<string, { wonValue: number; wins: number; quotes: number; unlocks: number }>) {
  const active = Object.entries(perTradie).filter(([, s]) => s.unlocks > 0 || s.quotes > 0 || s.wins > 0);
  const money: Record<string, number> = {};
  const jobs: Record<string, number> = {};
  for (const [id, s] of active) { money[id] = s.wonValue; jobs[id] = s.wins; }
  const moneyVals = Object.values(money);
  const jobVals = Object.values(jobs);
  return {
    totalTradies: active.length,
    quotingTradies: active.filter(([, s]) => s.quotes > 0).length,
    byMoney: rankOf(money),
    byJobs: rankOf(jobs),
    topMoney: moneyVals.length ? Math.max(...moneyVals) : 0,
    medianMoney: median(moneyVals),
    topJobs: jobVals.length ? Math.max(...jobVals) : 0,
    medianJobs: median(jobVals),
  };
}

export async function buildReportingV2(now = new Date()): Promise<{ leaderboards: number; regionDocs: number }> {
  let batch = db.batch();
  let ops = 0;
  const write = async (ref: FirebaseFirestore.DocumentReference, data: Record<string, any>) => {
    batch.set(ref, { ...data, builtAt: FieldValue.serverTimestamp() });
    if (++ops % 400 === 0) { await batch.commit(); batch = db.batch(); }
  };

  // 1. Leaderboards, from tradieAreaStats.
  const months90 = periodsFor('90d', now);
  const tas = await db.collection('tradieAreaStats').where('period', 'in', [...months90, 'all']).get();
  // key pc__tKey → window → tradieId → summed
  type S = { wonValue: number; wins: number; quotes: number; unlocks: number };
  const groups: Record<string, Record<Window, Record<string, S>>> = {};
  for (const doc of tas.docs) {
    const d = doc.data();
    const key = `${d.postcode}__${d.tradeKey}`;
    const g = groups[key] || (groups[key] = { month: {}, '90d': {}, all: {} });
    for (const w of WINDOWS) {
      if (!periodsFor(w, now).includes(d.period)) continue;
      const s = g[w][d.tradieId] || (g[w][d.tradieId] = { wonValue: 0, wins: 0, quotes: 0, unlocks: 0 });
      s.wonValue += Number(d.wonValue) || 0;
      s.wins += Number(d.wins) || 0;
      s.quotes += Number(d.quotes) || 0;
      s.unlocks += Number(d.unlocks) || 0;
    }
  }
  let leaderboards = 0;
  for (const [key, g] of Object.entries(groups)) {
    const [postcode, tradeKey] = key.split('__');
    for (const w of WINDOWS) {
      await write(db.collection('leaderboards').doc(`pc-${postcode}__${tradeKey}__${w}`), {
        postcode, tradeKey, window: w, ...buildLeaderboard(g[w]),
      });
      leaderboards += 1;
    }
  }

  // 2. State and Australia totals, from the postcode × trade docs.
  const periods = [...lastMonths(TREND_MONTHS, now), 'all'];
  const sums: Record<string, { level: string; key: string; tradeKey: string; trade: string; period: string; docs: any[] }> = {};
  for (let i = 0; i < periods.length; i += 10) {
    const snap = await db.collection('suburbTradeStats').where('period', 'in', periods.slice(i, i + 10)).get();
    for (const doc of snap.docs) {
      const d = doc.data();
      const state = stateOfPostcode(d.postcode);
      const scopes: [string, string][] = [['au', 'AU']];
      if (state) scopes.push(['state', state]);
      for (const [level, k] of scopes) {
        // Per trade only: a job posted under two trades is in both trades'
        // docs, so an "all trades" sum would count it twice.
        const id = `${level}-${k}__${d.tradeKey}__${d.period}`;
        const s = sums[id] || (sums[id] = { level, key: k, tradeKey: d.tradeKey, trade: d.trade, period: d.period, docs: [] });
        s.docs.push(d);
      }
    }
  }
  for (const [id, s] of Object.entries(sums)) {
    await write(db.collection('regionStats').doc(id), {
      level: s.level, key: s.key, tradeKey: s.tradeKey, trade: s.trade, period: s.period,
      postcodes: new Set(s.docs.map((d) => d.postcode)).size,
      ...sumDocs(s.docs, AREA_FIELDS),
    });
  }

  await batch.commit();
  return { leaderboards, regionDocs: Object.keys(sums).length };
}

export const buildReportingV2Nightly = onSchedule(
  { schedule: '30 3 * * *', timeZone: 'Australia/Sydney', timeoutSeconds: 540 },
  async () => {
    const r = await buildReportingV2();
    console.log(`Reporting v2: ${r.leaderboards} leaderboards, ${r.regionDocs} region docs.`);
  }
);

/** Admin only: run the nightly build now (the emulator never fires schedules). */
export const adminBuildReportingV2 = https.onCall({ timeoutSeconds: 540 }, async (request) => {
  if (!request.auth) throw new https.HttpsError('unauthenticated', 'User must be authenticated');
  const me = await db.collection('users').doc(request.auth.uid).get();
  if (me.data()?.userType !== 'admin') throw new https.HttpsError('permission-denied', 'Admin access required');
  return buildReportingV2();
});
