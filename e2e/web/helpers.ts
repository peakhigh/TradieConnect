/**
 * Shared Playwright helpers for TradieConnect web specs.
 * Uses stable testIDs + URL routing. Phone-OTP login reads the real code the
 * Auth emulator issued (it never sends an SMS and has no fixed test code).
 */
import { Page, expect } from '@playwright/test';
import { testids } from '../support/testids';

const PROJECT_ID = process.env.E2E_PROJECT_ID || 'tradie-mate-f852a';
const HOST = process.env.E2E_EMULATOR_HOST || '127.0.0.1';
const AUTH_PORT = process.env.E2E_AUTH_PORT || '9790';
const CODES_URL = `http://${HOST}:${AUTH_PORT}/emulator/v1/projects/${PROJECT_ID}/verificationCodes`;

const toE164 = (phone: string) => (phone.startsWith('0') ? `+61${phone.slice(1)}` : phone);

async function listCodes(): Promise<{ phoneNumber: string; code: string }[]> {
  const res = await fetch(CODES_URL);
  const body = await res.json();
  return body.verificationCodes || [];
}

/** Wait for a new OTP the Auth emulator issued to this phone after `seen` codes. */
export async function waitForOtp(phone: string, seen: number, timeoutMs = 15_000): Promise<string> {
  const e164 = toE164(phone);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const fresh = (await listCodes()).slice(seen).filter((c) => c.phoneNumber === e164);
    if (fresh.length) return fresh[fresh.length - 1].code;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`No OTP issued for ${e164} within ${timeoutMs}ms (is the Auth emulator running?)`);
}

/** Close the "OTP Sent" confirmation if it is showing (it covers the form). */
async function dismissAlert(page: Page): Promise<void> {
  const ok = page.getByText('OK', { exact: true });
  if (await ok.first().isVisible().catch(() => false)) await ok.first().click();
}

/**
 * Log in via phone + OTP. By default uses the code the emulator just issued;
 * pass `otp` to type a specific (e.g. wrong) code instead.
 */
export async function loginWithPhone(page: Page, phone: string, otp?: string): Promise<void> {
  await page.goto('/login');
  // LoginScreen: Input "Mobile Number" -> Button "Send OTP" -> Input
  // "Verification Code" -> Button "Verify & Login".
  await page.getByTestId(testids.inputField('Mobile Number')).fill(phone);
  const seen = (await listCodes()).length;
  await page.getByTestId(testids.button('Send OTP')).click();
  const code = otp ?? (await waitForOtp(phone, seen));
  const codeInput = page.getByTestId(testids.inputField('Verification Code'));
  await expect(codeInput).toBeVisible({ timeout: 15_000 });
  // The "OTP sent" alert (or a re-render) can clear the field just after it is
  // filled, so refill until the code is really in the box.
  await expect(async () => {
    await dismissAlert(page);
    if ((await codeInput.inputValue()) !== code) await codeInput.fill(code);
    await page.waitForTimeout(150);
    await expect(codeInput).toHaveValue(code, { timeout: 500 });
  }).toPass({ timeout: 10_000 });
  await page.getByTestId(testids.button('Verify & Login')).click();
  // With the real code, wait until the app has signed in and left /login, so
  // a following goto() doesn't race the auth state.
  if (otp === undefined) {
    await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 20_000 });
  }
}

/**
 * A main-navigation entry, whichever layout is showing: the desktop sidebar
 * (nav-*) or the phone bottom tabs (tab-*).
 */
export function navItem(page: Page, route: string) {
  return page.getByTestId(testids.nav(route)).or(page.getByTestId(testids.tab(route))).first();
}

/** Navigate directly by URL (TradieConnect uses real routing). */
export async function goto(page: Page, path: string): Promise<void> {
  await page.goto(path);
}

/** Sign out via the sidebar. */
export async function logout(page: Page): Promise<void> {
  await page.getByTestId(testids.signOut).click();
}

export async function expectFieldError(page: Page, label: string, contains?: string): Promise<void> {
  const err = page.getByTestId(testids.inputError(label));
  await expect(err).toBeVisible();
  if (contains) await expect(err).toContainText(contains);
}
