/** Steps shared by many flows: sign out, sign up / sign in with phone OTP. */
import { Actor } from './orca';
import { otpCount, waitForOtp } from './emulator';

/**
 * Sign this tab out completely. Loads a same-origin page that doesn't run the
 * app (the favicon), empties Firebase's auth store, then returns home.
 *
 * Empty the store, never delete the database: a delete is held back while any
 * old page still has the database open, then lands seconds later and silently
 * signs out whoever signed in meanwhile.
 */
export async function signOut(actor: Actor) {
  await actor.goto('/favicon.ico');
  const cleared = await actor.eval<string>(`new Promise((done) => {
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
    const open = indexedDB.open('firebaseLocalStorageDb');
    open.onupgradeneeded = () => { open.transaction.abort(); done('none'); }; // never signed in here
    open.onerror = () => done('none');
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains('firebaseLocalStorage')) { db.close(); return done('none'); }
      const tx = db.transaction('firebaseLocalStorage', 'readwrite');
      tx.objectStore('firebaseLocalStorage').clear();
      tx.oncomplete = () => { db.close(); done('cleared'); };
      tx.onerror = () => { db.close(); done('error'); };
    };
    setTimeout(() => done('timeout'), 5000);
  })`);
  if (cleared === 'error' || cleared === 'timeout') throw new Error(`[${actor.name}] could not clear the sign-in (${cleared})`);
  await actor.goto('/');
  await actor.waitFor('btn-sign-in', 30_000);
}

/** The app must be on the emulators: the "emulator mode" banner is the tell. */
export async function assertEmulatorApp(actor: Actor) {
  const ok = await actor.eval<boolean>(`/Running in emulator mode/i.test(document.body.innerText)`);
  if (!ok) throw new Error(`[${actor.name}] the app in this tab is not on the emulators — refusing to run`);
}

/**
 * Enter the phone number on the login screen, read the OTP from the Auth
 * emulator, close the "OTP Sent" dialog and verify.
 */
export async function completeOtp(actor: Actor, phone: string) {
  await actor.fill('input-mobile-number-input', phone);
  const seen = await otpCount();
  await actor.tap('btn-send-otp');
  const code = await waitForOtp(phone, seen);
  await actor.waitFor('input-verification-code-input');
  await actor.tapText('OK', 5_000).catch(() => undefined); // "OTP Sent" dialog
  await actor.fill('input-verification-code-input', code);
  await actor.tap('btn-verify-login');
  // Signed in once the login form is gone (tradie onboarding keeps the URL).
  await actor.waitUntil(
    `!document.querySelector('[data-testid="btn-verify-login"]') && !document.querySelector('[data-testid="btn-send-otp"]')`,
    25_000,
    'sign-in to finish',
  );
}

/** New user: Home → choose role → OTP. */
export async function signUp(actor: Actor, role: 'customer' | 'tradie', phone: string) {
  await actor.goto('/select');
  await actor.tap(`btn-continue-as-${role}`);
  await actor.waitFor('input-mobile-number-input');
  await completeOtp(actor, phone);
}

/** Existing user. */
export async function signIn(actor: Actor, phone: string) {
  await actor.goto('/login');
  await completeOtp(actor, phone);
}

/** Pick a day in the shared DatePicker: next month, given day. Returns the chosen date. */
export async function pickDateNextMonth(actor: Actor, pickerTestIdBase: string, day = 15) {
  await actor.tap(`${pickerTestIdBase}-open`);
  await actor.tap(`${pickerTestIdBase}-next`);
  await actor.tap(`${pickerTestIdBase}-day-${day}`);
}
