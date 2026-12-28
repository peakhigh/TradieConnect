/**
 * F2 · Job to quote.
 * The customer from F1 posts a job with a photo; the tradie from F1 finds it
 * by search, unlocks it ($0.50) and sends a quote; the customer sees it.
 * Leaves vars: jobId, jobWord, quoteId, quotePrice.
 */
import { Flow } from './lib/engine';
import { ensureSignedIn, need, postJob, uniqueWord, dismissDialog } from './lib/common';
import { getDoc, query, eventually, cents } from './lib/emulator';

const MATERIALS = 120;
const LABOUR = 300;

export const f2: Flow = {
  id: 'F2',
  title: 'Job to quote',
  actors: ['customer', 'tradie'],
  steps: [
    {
      name: 'Sign in both users',
      actor: 'customer',
      describe: 'Use the customer and tradie from F1 (signs them in if these tabs are new).',
      run: async ({ actors, vars }) => {
        need(vars, ['customerPhone', 'customerUid', 'tradiePhone', 'tradieUid'], 'F1');
        const [c, t] = await Promise.all([
          ensureSignedIn(actors.customer, vars.customerPhone),
          ensureSignedIn(actors.tradie, vars.tradiePhone),
        ]);
        const tradie = await getDoc(`users/${vars.tradieUid}`);
        if (!tradie?.isApproved) throw new Error('the tradie is not approved yet — finish F1');
        vars.walletBefore = cents(tradie.walletBalance);
        return `customer ${c}, tradie ${t}; tradie wallet $${vars.walletBefore.toFixed(2)}`;
      },
    },
    {
      name: 'Customer posts a job with a photo',
      actor: 'customer',
      describe: 'Electrical job in 2026 (the tradie’s trade and postcode), urgent, one photo.',
      run: async ({ actors, vars }) => {
        vars.jobWord = uniqueWord('flowjob');
        const description = `Two power points stopped working in the lounge room. Ref ${vars.jobWord}.`;
        vars.jobId = await postJob(actors.customer, vars.customerUid, {
          trade: 'Electrical',
          description,
          postcode: '2026',
          urgency: 'high',
          photo: true,
        });
        const job = await getDoc(`serviceRequests/${vars.jobId}`);
        if (job?.status !== 'new') throw new Error(`job status is ${job?.status}, expected new`);
        if ((job.photos || []).length !== 1) throw new Error(`job has ${(job.photos || []).length} photos, expected 1`);
        if (!(job.trades || []).includes('Electrical')) throw new Error('job trade is not Electrical');
        return `job saved with 1 photo (search word "${vars.jobWord}")`;
      },
    },
    {
      name: 'Tradie finds the job',
      actor: 'tradie',
      describe: 'Find jobs → search for the job’s unique word → the job card appears, still locked.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.goto('/tradie/explorer');
        await t.fill('input-search-input', vars.jobWord);
        await t.tap('btn-search');
        await t.waitFor(`job-card-${vars.jobId}`, 20_000);
        await t.waitFor(`btn-unlock-${vars.jobId}`);
        return 'job card shown with "Unlock $0.50"';
      },
    },
    {
      name: 'Tradie unlocks the job',
      actor: 'tradie',
      describe: 'Unlock $0.50 → confirm. Wallet drops by $0.50 and Submit Quote appears.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.tap(`btn-unlock-${vars.jobId}`);
        await t.tap('btn-unlock-confirm');
        await t.waitFor(`btn-submit-quote-${vars.jobId}`, 20_000);
        const user = await eventually(async () => {
          const u = await getDoc(`users/${vars.tradieUid}`);
          return u && cents(u.walletBalance) === cents(vars.walletBefore - 0.5) ? u : null;
        }, 'wallet charged $0.50');
        const unlocks = await query('quotes', [['serviceRequestId', 'EQUAL', vars.jobId], ['tradieId', 'EQUAL', vars.tradieUid]]);
        if (unlocks[0]?.status !== 'unlocked') throw new Error(`quote record is ${unlocks[0]?.status}, expected unlocked`);
        vars.quoteId = unlocks[0].id;
        const txns = await query('walletTransactions', [['userId', 'EQUAL', vars.tradieUid], ['type', 'EQUAL', 'unlock']]);
        if (!txns.length) throw new Error('no unlock transaction recorded');
        return `wallet $${cents(user.walletBalance).toFixed(2)}; unlock recorded`;
      },
    },
    {
      name: 'Tradie sends a quote',
      actor: 'tradie',
      describe: `Materials $${MATERIALS} + labour $${LABOUR} = $${MATERIALS + LABOUR}, 2 days, with a note.`,
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.tap(`btn-submit-quote-${vars.jobId}`);
        await t.fill('input-materials-cost-input', String(MATERIALS));
        await t.fill('input-labor-cost-input', String(LABOUR));
        await t.fill('input-timeline-days-input', '2');
        await t.fill('input-notes-input', `Can start Monday. Ref ${vars.jobWord}.`);
        await t.tap('btn-submit-quote');
        await dismissDialog(t, 10_000);
        vars.quotePrice = MATERIALS + LABOUR;
        const quote = await eventually(async () => {
          const q = await getDoc(`quotes/${vars.quoteId}`);
          return q?.status === 'quoted' ? q : null;
        }, 'quote saved as quoted', 20_000);
        if (cents(quote.totalPrice) !== vars.quotePrice) throw new Error(`quote total is $${quote.totalPrice}, expected $${vars.quotePrice}`);
        const job = await getDoc(`serviceRequests/${vars.jobId}`);
        if (job?.status !== 'quoted') throw new Error(`job status is ${job?.status}, expected quoted`);
        return `quote $${vars.quotePrice} sent; job now "quoted"`;
      },
    },
    {
      name: 'Customer sees the quote',
      actor: 'customer',
      describe: 'Dashboard shows the job with the tradie’s quote → the job page lists it with Accept.',
      run: async ({ actors, vars }) => {
        const c = actors.customer;
        await c.goto('/dashboard');
        await c.waitFor(`btn-compare-${vars.jobId}`, 20_000);
        await c.see(`$${vars.quotePrice}`);
        await c.see('Tom Testwell');
        await c.goto(`/request?requestId=${vars.jobId}`);
        await c.waitFor(`quote-card-${vars.quoteId}`, 20_000);
        await c.see(`$${vars.quotePrice}`);
        await c.waitFor(`btn-accept-quote-${vars.quoteId}`);
        return `quote card shows $${vars.quotePrice} with Accept`;
      },
    },
  ],
};
