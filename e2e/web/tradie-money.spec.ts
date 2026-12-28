/**
 * Phase 3 — Tradie money loop (web). Paths T4 (recharge), T2 (unlock), T3 (quote).
 * Highest-risk cluster: each UI action pairs with a strict firebase-admin
 * assertion on walletTransactions / quotes. Recharge is a dev credit
 * (PAYMENTS_LIVE=false), unlock/quote are Cloud Functions.
 * Prereqs: emulators + seeded + web served with .env.e2e; tradie logged in.
 */
import { test, expect } from '@playwright/test';
import { loginWithPhone, goto } from './helpers';
import { testids } from '../support/testids';
import { USERS } from '../support/fixtures';
import { walletTxnsForUser, quotesForTradie } from '../support/seed';

test.describe('T - tradie money loop', () => {
  // T4 — wallet recharge (dev credit) adds a positive transaction.
  test('T4: recharge adds a credit transaction and increases balance', async ({ page }) => {
    const txBefore = (await walletTxnsForUser(USERS.tradie.uid)).length;

    await loginWithPhone(page, USERS.tradie.phone);
    await goto(page, '/tradie/wallet');

    // Verified flow: "Recharge Wallet" opens a modal with amount chips, then a
    // confirm. With PAYMENTS_LIVE=false this is a dev credit (rechargeWalletFlow
    // -> rechargeWallet CF), no Stripe redirect. Amount chips are custom
    // TouchableOpacity (no testID yet) — we pick one by its visible $ label.
    await page.getByTestId(testids.button('Recharge Wallet')).click();
    await page.getByText(/^\$20(\.00)?$/).first().click().catch(() => {});
    // Confirm button inside the modal is labelled with the amount ("Recharge $20").
    await page.getByTestId(testids.button('Confirm Recharge')).click();

    // DATA: a new recharge (positive) transaction for the tradie.
    await expect
      .poll(async () => (await walletTxnsForUser(USERS.tradie.uid)).length, { timeout: 20_000 })
      .toBeGreaterThan(txBefore);
    const txns = await walletTxnsForUser(USERS.tradie.uid);
    const latestRecharge = txns.filter((t) => t.type === 'recharge').slice(-1)[0];
    expect(latestRecharge, 'expected a recharge transaction').toBeTruthy();
    expect(latestRecharge.amount).toBeGreaterThan(0);
  });

  // T2 + T3 — unlock the first unlockable job in the job finder (spends the
  // wallet), then quote on it. The data checks are the source of truth.
  test('T2/T3: unlock a request then submit a quote', async ({ page }) => {
    await loginWithPhone(page, USERS.tradie.phone);
    await goto(page, '/tradie/explorer');

    const unlockBtn = page.locator('[data-testid^="btn-unlock-"]:not([data-testid="btn-unlock-confirm"]):not([data-testid="btn-unlock-cancel"])').first();
    await expect(unlockBtn).toBeVisible({ timeout: 20_000 });
    const jobId = (await unlockBtn.getAttribute('data-testid'))!.replace('btn-unlock-', '');
    const txBefore = (await walletTxnsForUser(USERS.tradie.uid)).filter((t) => t.type === 'unlock').length;

    await unlockBtn.click();
    await page.getByTestId('btn-unlock-confirm').click();

    // DATA: an unlock debit was recorded.
    await expect
      .poll(async () => (await walletTxnsForUser(USERS.tradie.uid)).filter((t) => t.type === 'unlock' && t.amount < 0).length, { timeout: 20_000 })
      .toBeGreaterThan(txBefore);

    // Quote on it.
    await page.getByTestId(`btn-submit-quote-${jobId}`).click();
    await page.getByTestId('input-materials-cost-input').fill('100');
    await page.getByTestId('input-labor-cost-input').fill('250');
    await page.getByTestId('input-timeline-days-input').fill('2');
    await page.getByTestId('btn-submit-quote').click();

    // DATA: this tradie's quote on the job is now 'quoted' at $350.
    await expect
      .poll(async () => {
        const q = (await quotesForTradie(USERS.tradie.uid)).find((x) => x.serviceRequestId === jobId);
        return q ? `${q.status}:${q.totalPrice}` : 'none';
      }, { timeout: 20_000 })
      .toBe('quoted:350');
  });
});
