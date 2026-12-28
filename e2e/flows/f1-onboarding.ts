/**
 * F1 · Sign up and onboarding.
 * A new customer and a new tradie sign up side by side; the tradie completes
 * the 5-part onboarding and gets the $10 credit; an admin approves them.
 * Leaves vars for later flows: customerPhone/Uid, tradiePhone/Uid.
 */
import { Flow } from './lib/engine';
import { assertEmulatorApp, signOut, signUp, signIn, pickDateNextMonth } from './lib/common';
import { findOne, eventually, freshPhone } from './lib/emulator';

const ADMIN_PHONE = '0400000000'; // seeded admin (bin/data/seed.js)

export const f1: Flow = {
  id: 'F1',
  title: 'Sign up and onboarding',
  actors: ['customer', 'tradie', 'admin'],
  steps: [
    {
      name: 'Start clean',
      actor: 'customer',
      describe: 'Sign all three tabs out and pick two brand-new phone numbers.',
      run: async ({ actors, vars }) => {
        await Promise.all([signOut(actors.customer), signOut(actors.tradie), signOut(actors.admin)]);
        await Promise.all([assertEmulatorApp(actors.customer), assertEmulatorApp(actors.tradie), assertEmulatorApp(actors.admin)]);
        vars.customerPhone = freshPhone();
        vars.tradiePhone = freshPhone();
        return `customer ${vars.customerPhone}, tradie ${vars.tradiePhone}`;
      },
    },
    {
      name: 'Customer signs up',
      actor: 'customer',
      describe: 'Choose "Customer", enter the new number and the text code. The one-question welcome screen opens.',
      run: async ({ actors, vars }) => {
        await signUp(actors.customer, 'customer', vars.customerPhone);
        await actors.customer.waitFor('btn-save-welcome', 20_000);
        const user = await eventually(() => findOne('users', 'phoneNumber', vars.customerPhone), 'customer user doc created');
        if (user.userType !== 'customer') throw new Error(`userType is ${user.userType}, expected customer`);
        vars.customerUid = user.id;
        return 'customer account created, welcome screen shown';
      },
    },
    {
      name: 'Customer answers the welcome question',
      actor: 'customer',
      describe: 'First name "Fi" and home postcode 2026 → Continue. Lands on an empty dashboard.',
      run: async ({ actors, vars }) => {
        const c = actors.customer;
        await c.fill('input-first-name-input', 'Fi');
        await c.fill('input-home-postcode-input', '2026');
        await c.tap('btn-save-welcome');
        await c.see('Get your first quotes', 20_000);
        const user = await eventually(async () => {
          const u = await findOne('users', 'phoneNumber', vars.customerPhone);
          return u?.firstName === 'Fi' ? u : null;
        }, 'first name saved');
        if (user.postcode !== '2026') throw new Error(`home postcode is ${user.postcode}, expected 2026`);
        return 'name and home postcode saved, empty dashboard shown';
      },
    },
    {
      name: 'Customer fills in their profile',
      actor: 'customer',
      describe: 'Open Profile, add name and email, save.',
      run: async ({ actors, vars }) => {
        const c = actors.customer;
        await c.goto('/profile');
        await c.tap('btn-edit-profile');
        await c.fill('input-first-name-input', 'Fiona');
        await c.fill('input-last-name-input', 'Flow');
        await c.fill('input-email-input', `fiona.${vars.customerPhone}@example.com`);
        await c.tap('btn-save');
        await c.tapText('OK', 8_000).catch(() => undefined); // "Profile updated" dialog
        await eventually(async () => (await findOne('users', 'phoneNumber', vars.customerPhone))?.firstName === 'Fiona', 'first name saved');
        await c.see('Fiona Flow');
        return 'name and email saved';
      },
    },
    {
      name: 'Tradie signs up',
      actor: 'tradie',
      describe: 'Choose "Tradie", enter the new number and the text code. Onboarding starts.',
      run: async ({ actors, vars }) => {
        await signUp(actors.tradie, 'tradie', vars.tradiePhone);
        await actors.tradie.waitFor('input-first-name-input', 20_000);
        const user = await eventually(() => findOne('users', 'phoneNumber', vars.tradiePhone), 'tradie user doc created');
        if (user.userType !== 'tradie') throw new Error(`userType is ${user.userType}, expected tradie`);
        if (user.onboardingCompleted) throw new Error('onboarding already marked complete');
        vars.tradieUid = user.id;
        return 'tradie account created, onboarding open';
      },
    },
    {
      name: 'Tradie: personal details',
      actor: 'tradie',
      describe: 'Name, email, and "Sole Trader" (which skips the business step).',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.fill('input-first-name-input', 'Tom');
        await t.fill('input-last-name-input', 'Testwell');
        await t.fill('input-email-address-input', `tom.${vars.tradiePhone}@example.com`);
        await t.tap('option-sole-trader');
        await t.tap('btn-next');
        await t.waitFor('input-licence-number-input');
        return 'on to the licence step';
      },
    },
    {
      name: 'Tradie: licence',
      actor: 'tradie',
      describe: 'Licence number, name on licence, class and expiry date.',
      run: async ({ actors }) => {
        const t = actors.tradie;
        await t.fill('input-licence-number-input', 'EL-FLOW-1001');
        await t.fill('input-name-on-licence-input', 'Tom Testwell');
        await t.fill('input-licence-class-input', 'Class A');
        await pickDateNextMonth(t, 'date-licence-expiry-date');
        await t.tap('btn-next');
        await t.waitFor('input-policy-number-input');
        return 'on to the insurance step';
      },
    },
    {
      name: 'Tradie: insurance',
      actor: 'tradie',
      describe: 'Policy number, policy holder, expiry date and liability limit.',
      run: async ({ actors }) => {
        const t = actors.tradie;
        await t.fill('input-policy-number-input', 'POL-FLOW-2002');
        await t.fill('input-name-of-policy-holder-input', 'Tom Testwell');
        await pickDateNextMonth(t, 'date-expiry-date');
        await t.fill('input-liability-limit-input', '1000000');
        await t.tap('btn-next');
        await t.waitFor('chip-trade-electrical');
        return 'on to trades and postcodes';
      },
    },
    {
      name: 'Tradie: trades and postcodes',
      actor: 'tradie',
      describe: 'Pick Electrical, add postcode 2026, finish. Expect the $10 sign-up credit.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.tap('chip-trade-electrical');
        await t.fill('input-postcode-input', '2026');
        await t.tap('btn-add-postcode');
        await t.tap('btn-complete');
        // The app may show a success screen with "Go to Dashboard", or switch
        // to the dashboard on its own once onboarding is saved.
        await t.waitUntil(
          `!!document.querySelector('[data-testid="btn-go-to-dashboard"]') || /Wallet balance/.test(document.body.innerText)`,
          25_000,
          'the success screen or the dashboard',
        );
        if (await t.eval<boolean>(`!!document.querySelector('[data-testid="btn-go-to-dashboard"]')`)) {
          await t.tap('btn-go-to-dashboard');
        }
        await t.see('Wallet balance', 25_000);
        await t.see('$10.00');
        const user = await eventually(async () => {
          const u = await findOne('users', 'phoneNumber', vars.tradiePhone);
          return u?.onboardingCompleted && u.signupBonusGranted ? u : null;
        }, 'onboarding completed with sign-up bonus');
        if (user.walletBalance !== 10) throw new Error(`wallet is $${user.walletBalance}, expected $10`);
        if (!(user.interestedTrades || []).includes('Electrical')) throw new Error('Electrical not saved as a trade');
        return 'dashboard shows $10.00; trades and postcode saved';
      },
    },
    {
      name: 'Admin sees the new tradie',
      actor: 'admin',
      describe: 'Admin signs in; the new tradie is in "Tradies awaiting approval".',
      run: async ({ actors, vars }) => {
        await signIn(actors.admin, ADMIN_PHONE);
        await actors.admin.see('Tradies awaiting approval', 20_000);
        await actors.admin.waitFor(`btn-approve-${vars.tradieUid}`, 20_000);
        await actors.admin.see('Tom Testwell');
        return 'Tom Testwell is waiting for approval';
      },
    },
    {
      name: 'Admin approves the tradie',
      actor: 'admin',
      describe: 'Press Approve. The tradie can now unlock jobs.',
      run: async ({ actors, vars }) => {
        await actors.admin.tap(`btn-approve-${vars.tradieUid}`);
        await eventually(async () => (await findOne('users', 'phoneNumber', vars.tradiePhone))?.isApproved === true, 'tradie approved');
        await actors.admin.waitUntil(
          `!document.querySelector('[data-testid="btn-approve-${vars.tradieUid}"]')`,
          15_000,
          'the tradie to leave the pending list',
        );
        return 'approved; removed from the pending list';
      },
    },
  ],
};
