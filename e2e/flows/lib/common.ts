/** Steps shared by many flows: sign out, sign up / sign in with phone OTP. */
import { Actor } from './orca';
import { otpCount, waitForOtp, query } from './emulator';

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

/** Fail early with a clear message when a flow needs data from an earlier flow. */
export function need(vars: Record<string, any>, keys: string[], from: string) {
  const missing = keys.filter((k) => vars[k] == null);
  if (missing.length) throw new Error(`Missing ${missing.join(', ')}: run ${from} first, or both together (npm run flows -- ${from} …)`);
}

/**
 * Make sure this tab is signed in as `phone`. Fresh tabs start signed out, so
 * a flow run on its own (F2 without F1 in the same run) signs in here.
 */
export async function ensureSignedIn(actor: Actor, phone: string) {
  await actor.goto('/');
  const current = await actor.eval<string>(`(JSON.parse(localStorage.getItem('tradieapp_user') || 'null') || {}).phoneNumber || ''`);
  if (current === phone) return 'already signed in';
  if (current) await signOut(actor);
  await signIn(actor, phone);
  return 'signed in';
}

/** Close an app dialog ("Success", "OTP Sent"…) if one is showing. */
export async function dismissDialog(actor: Actor, timeoutMs = 6_000) {
  await actor.tapText('OK', timeoutMs).catch(() => undefined);
}

/** Untick every selected trade chip (the dev autofill pre-selects some). */
export async function clearTrades(actor: Actor) {
  await actor.eval(`(() => {
    document.querySelectorAll('[data-testid^="chip-trade-"][aria-checked="true"]').forEach((el) => {
      const r = el.getBoundingClientRect(); if (r.width > 0) el.click();
    });
    return true;
  })()`);
}

/**
 * The web app opens the system file picker for uploads, which a script can't
 * drive. Instead, the next picker this page opens receives a small generated
 * PNG, exactly as if the user had chosen it.
 */
export async function preparePhoto(actor: Actor, name = 'flow-photo.png') {
  await actor.eval(`new Promise((done) => {
    const c = document.createElement('canvas'); c.width = 120; c.height = 90;
    const g = c.getContext('2d'); g.fillStyle = '#f59e0b'; g.fillRect(0, 0, 120, 90);
    g.fillStyle = '#0b2545'; g.font = 'bold 18px sans-serif'; g.fillText('FLOW', 34, 52);
    c.toBlob((blob) => {
      window.__flowNextFiles = [new File([blob], ${JSON.stringify(name)}, { type: 'image/png' })];
      if (!window.__flowPickerPatched) {
        window.__flowPickerPatched = true;
        const realClick = HTMLInputElement.prototype.click;
        HTMLInputElement.prototype.click = function () {
          if (this.type === 'file' && window.__flowNextFiles) {
            const dt = new DataTransfer(); window.__flowNextFiles.forEach((f) => dt.items.add(f));
            window.__flowNextFiles = null;
            this.files = dt.files;
            this.dispatchEvent(new Event('change', { bubbles: true }));
            return;
          }
          return realClick.call(this);
        };
      }
      done(true);
    }, 'image/png');
  })`);
}

export interface JobInput {
  trade: string;        // e.g. 'Electrical'
  description: string;  // include a unique word so it can be searched for
  postcode: string;
  urgency?: 'low' | 'medium' | 'high';
  photo?: boolean;
}

/** Customer posts a job through the form. Returns the new job's id (from the data). */
export async function postJob(actor: Actor, customerUid: string, job: JobInput): Promise<string> {
  const token = job.description.toLowerCase().split(/[^a-z0-9]+/).find((w) => /\d/.test(w) && w.length > 5) || '';
  await actor.goto('/post-request');
  await actor.waitFor('btn-post-service-request', 20_000);
  await clearTrades(actor);
  await actor.tap(`chip-trade-${job.trade.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
  await actor.fill('input-job-description-input', job.description);
  await actor.fill('input-job-postcode-input', job.postcode);
  await actor.tap(`btn-urgency-${job.urgency || 'medium'}`);
  if (job.photo) {
    await preparePhoto(actor);
    await actor.tap('btn-upload-files');
    await actor.see(/Photos & Documents \(1\//, 10_000);
  }
  await actor.tap('btn-post-service-request');
  await actor.waitForPath((p) => p.startsWith('/dashboard'), 'the dashboard after posting', 40_000);
  const filters: [string, 'EQUAL' | 'ARRAY_CONTAINS', string][] = [['customerId', 'EQUAL', customerUid]];
  if (token) filters.push(['searchKeywords', 'ARRAY_CONTAINS', token]);
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const rows = await query('serviceRequests', filters);
    const hit = rows.find((r) => r.description === job.description);
    if (hit) return hit.id;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('the job was not saved');
}

/** A short unique word for this run, e.g. "flow3k9x2a", to search for. */
export const uniqueWord = (prefix = 'flow') => `${prefix}${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 90 + 10)}`;
