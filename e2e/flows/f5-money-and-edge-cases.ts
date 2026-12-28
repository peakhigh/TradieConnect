/**
 * F5 · Money and edge cases.
 * A second job: the tradie can't unlock it with too little money, recharges,
 * unlocks, quotes, edits the quote, withdraws it; then the customer cancels the
 * job and the tradie's $0.50 unlock fee is refunded.
 */
import { Flow } from './lib/engine';
import { ensureSignedIn, need, postJob, uniqueWord, dismissDialog } from './lib/common';
import { getDoc, query, eventually, cents, setNumbers } from './lib/emulator';

const LOW_BALANCE = 0.2;
const RECHARGE = 5;

export const f5: Flow = {
  id: 'F5',
  title: 'Money and edge cases',
  actors: ['customer', 'tradie'],
  steps: [
    {
      name: 'Customer posts a second job',
      actor: 'customer',
      describe: 'Signs both users in if needed, then posts another Electrical job in 2026 (no photo).',
      run: async ({ actors, vars }) => {
        need(vars, ['customerPhone', 'customerUid', 'tradiePhone', 'tradieUid'], 'F1');
        await Promise.all([ensureSignedIn(actors.customer, vars.customerPhone), ensureSignedIn(actors.tradie, vars.tradiePhone)]);
        vars.job2Word = uniqueWord('flowtwo');
        vars.job2Id = await postJob(actors.customer, vars.customerUid, {
          trade: 'Electrical',
          description: `Need an outdoor light installed by the back door. Ref ${vars.job2Word}.`,
          postcode: '2026',
          urgency: 'low',
        });
        return `job posted (search word "${vars.job2Word}")`;
      },
    },
    {
      name: 'Unlock refused when the wallet is low',
      actor: 'tradie',
      describe: `Test setup puts $${LOW_BALANCE.toFixed(2)} in the wallet. Unlock → “Insufficient Balance”, nothing charged.`,
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await setNumbers(`users/${vars.tradieUid}`, { walletBalance: LOW_BALANCE }); // emulator-only test setup
        await t.goto('/tradie/explorer');
        await t.fill('input-search-input', vars.job2Word);
        await t.tap('btn-search');
        await t.tap(`btn-unlock-${vars.job2Id}`, 20_000);
        await t.tap('btn-unlock-confirm');
        await t.see('Insufficient Balance', 15_000);
        await dismissDialog(t);
        const u = await getDoc(`users/${vars.tradieUid}`);
        if (cents(u?.walletBalance) !== LOW_BALANCE) throw new Error(`wallet changed to $${u?.walletBalance}`);
        const unlocks = await query('quotes', [['serviceRequestId', 'EQUAL', vars.job2Id], ['tradieId', 'EQUAL', vars.tradieUid]]);
        if (unlocks.length) throw new Error('the job was unlocked despite the low balance');
        return 'refused with "Insufficient Balance"; wallet unchanged';
      },
    },
    {
      name: `Tradie recharges $${RECHARGE}`,
      actor: 'tradie',
      describe: `Wallet → Recharge Wallet → $${RECHARGE} → confirm (a dev credit; payments aren’t live).`,
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.goto('/tradie/wallet');
        await t.tap('btn-recharge-wallet');
        await t.tap(`chip-recharge-${RECHARGE}`);
        await t.tap('btn-confirm-recharge');
        await dismissDialog(t, 8_000);
        const want = cents(LOW_BALANCE + RECHARGE);
        await eventually(async () => cents((await getDoc(`users/${vars.tradieUid}`))?.walletBalance) === want, `wallet at $${want}`, 20_000);
        await t.see(`$${want.toFixed(2)}`, 15_000);
        return `wallet $${want.toFixed(2)}`;
      },
    },
    {
      name: 'Tradie unlocks and quotes',
      actor: 'tradie',
      describe: 'Unlock the second job ($0.50), then quote $250.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.goto('/tradie/explorer');
        await t.fill('input-search-input', vars.job2Word);
        await t.tap('btn-search');
        await t.tap(`btn-unlock-${vars.job2Id}`, 20_000);
        await t.tap('btn-unlock-confirm');
        await t.tap(`btn-submit-quote-${vars.job2Id}`, 20_000);
        await t.fill('input-materials-cost-input', '50');
        await t.fill('input-labor-cost-input', '200');
        await t.fill('input-timeline-days-input', '1');
        await t.tap('btn-submit-quote');
        await dismissDialog(t, 10_000);
        const q = await eventually(async () => {
          const rows = await query('quotes', [['serviceRequestId', 'EQUAL', vars.job2Id], ['tradieId', 'EQUAL', vars.tradieUid]]);
          return rows[0]?.status === 'quoted' ? rows[0] : null;
        }, 'quote saved');
        vars.quote2Id = q.id;
        const want = cents(LOW_BALANCE + RECHARGE - 0.5);
        const u = await getDoc(`users/${vars.tradieUid}`);
        if (cents(u?.walletBalance) !== want) throw new Error(`wallet is $${u?.walletBalance}, expected $${want}`);
        return `quoted $${q.totalPrice}; wallet $${want.toFixed(2)}`;
      },
    },
    {
      name: 'Tradie edits the quote',
      actor: 'tradie',
      describe: 'My jobs → Edit → labour $180 (total $230) → Update. The customer sees the new price.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.goto('/tradie/history');
        await t.tap('tab-my-quotes');
        await t.tap(`btn-edit-quote-${vars.quote2Id}`, 20_000);
        await t.fill('input-labor-cost-input', '180');
        await t.tap('btn-update-quote');
        await dismissDialog(t, 10_000);
        await eventually(async () => cents((await getDoc(`quotes/${vars.quote2Id}`))?.totalPrice) === 230, 'quote total $230');
        await actors.customer.goto(`/request?requestId=${vars.job2Id}`);
        await actors.customer.waitFor(`quote-card-${vars.quote2Id}`, 20_000);
        await actors.customer.see('$230');
        return 'quote now $230; customer sees it';
      },
    },
    {
      name: 'Tradie withdraws the quote',
      actor: 'tradie',
      describe: 'My jobs → Withdraw → confirm. The customer can no longer accept it.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.tap(`btn-withdraw-quote-${vars.quote2Id}`);
        await t.tap('btn-withdraw-confirm');
        await eventually(async () => (await getDoc(`quotes/${vars.quote2Id}`))?.status === 'withdrawn', 'quote withdrawn');
        await actors.customer.goto(`/request?requestId=${vars.job2Id}`);
        await actors.customer.waitFor('btn-cancel-request', 20_000);
        if (await actors.customer.has(`btn-accept-quote-${vars.quote2Id}`)) throw new Error('the customer can still accept the withdrawn quote');
        return 'withdrawn; no Accept button for the customer';
      },
    },
    {
      name: 'Customer cancels; tradie refunded',
      actor: 'customer',
      describe: 'Cancel Request → confirm. The tradie gets the $0.50 unlock fee back.',
      run: async ({ actors, vars }) => {
        const c = actors.customer;
        const before = cents((await getDoc(`users/${vars.tradieUid}`))?.walletBalance);
        await c.goto(`/request?requestId=${vars.job2Id}`);
        await c.tap('btn-cancel-request');
        await c.tap('btn-cancel-confirm');
        await c.waitGone('btn-cancel-confirm', 20_000);
        await eventually(async () => (await getDoc(`serviceRequests/${vars.job2Id}`))?.status === 'cancelled', 'job cancelled');
        const after = await eventually(async () => {
          const b = cents((await getDoc(`users/${vars.tradieUid}`))?.walletBalance);
          return b === cents(before + 0.5) ? b : null;
        }, 'tradie refunded $0.50', 20_000);
        const refunds = await query('walletTransactions', [['userId', 'EQUAL', vars.tradieUid], ['type', 'EQUAL', 'refund']]);
        if (!refunds.length) throw new Error('no refund transaction recorded');
        await actors.tradie.goto('/tradie/wallet');
        await actors.tradie.see(`$${after.toFixed(2)}`, 15_000);
        return `job cancelled; wallet $${before.toFixed(2)} → $${after.toFixed(2)}`;
      },
    },
  ],
};
