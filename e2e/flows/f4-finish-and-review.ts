/**
 * F4 · Finish and review.
 * The customer marks the F3 job complete and rates the tradie 4★; the tradie's
 * earnings (less the 5% commission), job count and rating update; the customer
 * edits the review to 5★ and the tradie's profile shows it as edited.
 */
import { Flow } from './lib/engine';
import { ensureSignedIn, need } from './lib/common';
import { getDoc, query, eventually, cents } from './lib/emulator';

const COMMISSION = 0.05;

export const f4: Flow = {
  id: 'F4',
  title: 'Finish and review',
  actors: ['customer', 'tradie'],
  steps: [
    {
      name: 'Sign in both users',
      actor: 'customer',
      describe: 'Use the hired job from F3.',
      run: async ({ actors, vars }) => {
        need(vars, ['customerPhone', 'tradiePhone', 'jobId', 'quoteId', 'quotePrice'], 'F3');
        await Promise.all([ensureSignedIn(actors.customer, vars.customerPhone), ensureSignedIn(actors.tradie, vars.tradiePhone)]);
        const job = await getDoc(`serviceRequests/${vars.jobId}`);
        if (job?.status !== 'assigned') throw new Error(`the job is ${job?.status}, expected assigned — run F3 first`);
        const tradie = await getDoc(`users/${vars.tradieUid}`);
        vars.earnedBefore = cents(tradie?.totalEarnings || 0);
        vars.jobsBefore = tradie?.totalJobs || 0;
        return `job is assigned; tradie has ${vars.jobsBefore} completed jobs`;
      },
    },
    {
      name: 'Customer marks the job complete',
      actor: 'customer',
      describe: 'Mark Job Complete → 4 stars → short review → Complete.',
      run: async ({ actors, vars }) => {
        const c = actors.customer;
        await c.goto(`/request?requestId=${vars.jobId}`);
        await c.tap('btn-mark-complete');
        await c.tap('btn-star-4');
        await c.fill('input-review-input', 'Quick, tidy work. Fixed both power points.');
        await c.tap('btn-complete-and-rate');
        await c.waitFor('btn-edit-review', 25_000);
        const job = await eventually(async () => {
          const j = await getDoc(`serviceRequests/${vars.jobId}`);
          return j?.status === 'completed' ? j : null;
        }, 'job completed');
        if (job.rating !== 4) throw new Error(`job rating is ${job.rating}, expected 4`);
        if (cents(job.finalPrice) !== cents(vars.quotePrice)) throw new Error(`final price is $${job.finalPrice}, expected $${vars.quotePrice}`);
        vars.reviewId = job.reviewId;
        return `completed at $${job.finalPrice}; 4★ review saved`;
      },
    },
    {
      name: 'Tradie gets paid (less 5%)',
      actor: 'tradie',
      describe: 'The job’s price is recorded as an earning, minus a 5% platform fee; the dashboard shows the new total.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        const commission = cents(vars.quotePrice * COMMISSION);
        const net = cents(vars.quotePrice - commission);
        const tradie = await eventually(async () => {
          const u = await getDoc(`users/${vars.tradieUid}`);
          return u && cents(u.totalEarnings) === cents(vars.earnedBefore + net) ? u : null;
        }, `total earnings up by $${net}`);
        const txns = await query('walletTransactions', [['userId', 'EQUAL', vars.tradieUid], ['serviceRequestId', 'EQUAL', vars.jobId]]);
        const earning = txns.find((x) => x.type === 'earning');
        const fee = txns.find((x) => x.type === 'commission');
        if (cents(earning?.amount) !== cents(vars.quotePrice)) throw new Error(`earning is $${earning?.amount}, expected $${vars.quotePrice}`);
        if (cents(Math.abs(fee?.amount || 0)) !== commission) throw new Error(`commission is $${fee?.amount}, expected $${commission}`);
        if ((tradie.totalJobs || 0) !== vars.jobsBefore + 1) throw new Error(`completed jobs is ${tradie.totalJobs}, expected ${vars.jobsBefore + 1}`);
        await t.goto('/tradie/dashboard');
        await t.see('Total earned', 20_000);
        await t.see(`$${Math.round(tradie.totalEarnings)}`);
        return `earned $${vars.quotePrice} − $${commission} fee = $${net}; jobs ${tradie.totalJobs}`;
      },
    },
    {
      name: 'Tradie’s rating updates',
      actor: 'tradie',
      describe: 'Dashboard shows a 4.0 rating; Profile lists the review.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        const tradie = await getDoc(`users/${vars.tradieUid}`);
        if (Number(tradie?.rating).toFixed(1) !== '4.0') throw new Error(`rating is ${tradie?.rating}, expected 4.0`);
        await t.see('4.0');
        await t.goto('/tradie/profile');
        await t.see('Quick, tidy work', 20_000);
        return 'rating 4.0; review on the profile';
      },
    },
    {
      name: 'Customer edits the review to 5★',
      actor: 'customer',
      describe: 'Edit review → 5 stars → Save.',
      run: async ({ actors, vars }) => {
        const c = actors.customer;
        await c.goto(`/request?requestId=${vars.jobId}`);
        await c.tap('btn-edit-review');
        await c.tap('btn-star-5');
        await c.fill('input-review-input', 'Quick, tidy work. Fixed both power points. Came back to check too!');
        await c.tap('btn-save-review');
        await c.see('Edited', 20_000);
        const review = await eventually(async () => {
          const r = vars.reviewId ? await getDoc(`reviews/${vars.reviewId}`) : null;
          return r?.rating === 5 && r.editedAt ? r : null;
        }, 'review saved as 5★ and edited');
        return `review now ${review.rating}★, marked edited`;
      },
    },
    {
      name: 'Tradie sees the edited review',
      actor: 'tradie',
      describe: 'Rating becomes 5.0; the profile review shows “edited”.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await eventually(async () => Number((await getDoc(`users/${vars.tradieUid}`))?.rating).toFixed(1) === '5.0', 'rating 5.0');
        await t.goto('/tradie/profile');
        await t.see('Came back to check too', 20_000);
        await t.see('edited');
        return 'rating 5.0; review shows "edited"';
      },
    },
  ],
};
