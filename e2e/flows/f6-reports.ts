/**
 * F6 · Reports (tradie reporting v2).
 * The tradie's "Your standing" figures match the stored stats, then move live:
 * a new quote adds to "Quotes sent", being hired adds to "Jobs won".
 */
import { Flow } from './lib/engine';
import { Actor } from './lib/orca';
import { ensureSignedIn, need, postJob, uniqueWord, dismissDialog } from './lib/common';
import { getDoc, query, eventually } from './lib/emulator';

const TRADE = 'Electrical';
const POSTCODE = '2026';
const firstNumber = (s: string) => Number((s.match(/\d+/) || ['NaN'])[0]);

/** The tradie's all-time stats doc for Electrical in 2026. */
const statsPath = (uid: string) => `tradieAreaStats/${uid}__pc-${POSTCODE}__electrical__all`;

/** Open Insights on Electrical · 2026 · All time and read the two tiles. */
async function openReport(t: Actor) {
  await t.goto('/tradie/insights');
  await t.waitFor('standing-report', 20_000);
  await t.tap(`report-trade-${TRADE.toLowerCase()}`);
  await t.tap(`report-area-pc-${POSTCODE}`);
  await t.tap('report-window-all');
  await t.waitFor('report-me', 20_000);
}

export const f6: Flow = {
  id: 'F6',
  title: 'Reports',
  actors: ['customer', 'tradie'],
  steps: [
    {
      name: 'Tradie opens their report',
      actor: 'tradie',
      describe: `Insights → Your standing → ${TRADE} · ${POSTCODE} · All time. The tiles match the stored stats.`,
      run: async ({ actors, vars }) => {
        need(vars, ['customerPhone', 'customerUid', 'tradiePhone', 'tradieUid'], 'F1');
        const cfg = await getDoc('config/reporting');
        if (!cfg?.v2Enabled) throw new Error('reporting v2 is switched off: config/reporting.v2Enabled must be true (run npm run e2e:seed)');
        await Promise.all([ensureSignedIn(actors.customer, vars.customerPhone), ensureSignedIn(actors.tradie, vars.tradiePhone)]);
        const t = actors.tradie;
        await openReport(t);
        const s = (await getDoc(statsPath(vars.tradieUid))) || {};
        vars.quotesBefore = Number(s.quotes) || 0;
        vars.winsBefore = Number(s.wins) || 0;
        await t.waitText('report-me-quotes', (x) => firstNumber(x) === vars.quotesBefore, `Quotes sent = ${vars.quotesBefore}`);
        await t.waitText('report-me-wins', (x) => firstNumber(x) === vars.winsBefore, `Jobs won = ${vars.winsBefore}`);
        return `report shown: ${vars.quotesBefore} quotes sent, ${vars.winsBefore} won (matches the data)`;
      },
    },
    {
      name: 'Customer posts a job',
      actor: 'customer',
      describe: `A new ${TRADE} job in ${POSTCODE}.`,
      run: async ({ actors, vars }) => {
        vars.job6Word = uniqueWord('flowsix');
        vars.job6Id = await postJob(actors.customer, vars.customerUid, {
          trade: TRADE,
          description: `Ceiling fan to replace in the bedroom. Ref ${vars.job6Word}.`,
          postcode: POSTCODE,
          urgency: 'medium',
        });
        return 'job posted';
      },
    },
    {
      name: 'Tradie quotes; "Quotes sent" goes up',
      actor: 'tradie',
      describe: 'Unlock the job, quote $300, then the report shows one more quote sent.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.goto('/tradie/explorer');
        await t.fill('input-search-input', vars.job6Word);
        await t.tap('btn-search');
        await t.tap(`btn-unlock-${vars.job6Id}`, 20_000);
        await t.tap('btn-unlock-confirm');
        await t.tap(`btn-submit-quote-${vars.job6Id}`, 20_000);
        await t.fill('input-materials-cost-input', '60');
        await t.fill('input-labor-cost-input', '240');
        await t.fill('input-timeline-days-input', '1');
        await t.tap('btn-submit-quote');
        await dismissDialog(t, 10_000);
        const q = await eventually(async () => {
          const rows = await query('quotes', [['serviceRequestId', 'EQUAL', vars.job6Id], ['tradieId', 'EQUAL', vars.tradieUid]]);
          return rows[0]?.status === 'quoted' ? rows[0] : null;
        }, 'quote saved');
        vars.quote6Id = q.id;
        const want = vars.quotesBefore + 1;
        await eventually(async () => Number((await getDoc(statsPath(vars.tradieUid)))?.quotes) === want, `stats: ${want} quotes`, 20_000);
        await openReport(t);
        await t.waitText('report-me-quotes', (x) => firstNumber(x) === want, `Quotes sent = ${want}`);
        return `Quotes sent ${vars.quotesBefore} → ${want}`;
      },
    },
    {
      name: 'Customer hires the tradie',
      actor: 'customer',
      describe: 'Accept the $300 quote with an address.',
      run: async ({ actors, vars }) => {
        const c = actors.customer;
        await c.goto(`/request?requestId=${vars.job6Id}`);
        await c.tap(`btn-accept-quote-${vars.quote6Id}`);
        await c.fill('input-accept-address', '3 Report Lane, Bondi NSW 2026');
        const phone = await c.eval<string>(`(document.querySelector('[data-testid="input-accept-phone"]') || {}).value || ''`);
        if (!phone) await c.fill('input-accept-phone', vars.customerPhone);
        await c.tap('btn-accept-confirm');
        await c.waitGone('btn-accept-confirm', 20_000);
        await eventually(async () => (await getDoc(`quotes/${vars.quote6Id}`))?.status === 'accepted', 'quote accepted');
        return 'hired';
      },
    },
    {
      name: 'Tradie sees the win and the trend',
      actor: 'tradie',
      describe: '"Jobs won" goes up by one; Show trend opens the month-by-month chart.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        const want = vars.winsBefore + 1;
        const s = await eventually(async () => {
          const d = await getDoc(statsPath(vars.tradieUid));
          return Number(d?.wins) === want ? d : null;
        }, `stats: ${want} wins`, 20_000);
        await openReport(t);
        await t.waitText('report-me-wins', (x) => firstNumber(x) === want, `Jobs won = ${want}`);
        // The rank line: held back below the threshold, else a position. Ranks
        // are built overnight, so today's win isn't in them yet.
        await t.see(/Not enough data yet: \d+ of \d+ active tradies|You're #\d+ of \d+|Not ranked yet/);
        await t.tap('btn-report-trend');
        await t.waitFor('report-trend', 20_000);
        return `Jobs won ${vars.winsBefore} → ${want}; won value $${s.wonValue}; rank line shown; trend shown`;
      },
    },
  ],
};
