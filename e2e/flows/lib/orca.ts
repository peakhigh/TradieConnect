/**
 * Web adapter: drives one Orca browser tab through the `orca browser` CLI.
 *
 * Some orca commands act on the *active* tab even when given --page, so every
 * action switches to its tab first. Reads (eval) go straight to the page.
 * A later emulator adapter implements the same Actor interface.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

async function orca(args: string[], timeoutMs = 60_000): Promise<any> {
  try {
    const { stdout } = await run('orca', [...args, '--json'], { timeout: timeoutMs, maxBuffer: 20 * 1024 * 1024 });
    const parsed = JSON.parse(stdout);
    if (parsed.ok === false) throw new Error(parsed.error?.message || JSON.stringify(parsed.error || parsed));
    return parsed.result;
  } catch (e: any) {
    const out = e.stdout ? String(e.stdout) : '';
    let msg = e.message;
    try {
      const parsed = JSON.parse(out);
      msg = parsed.error?.message || msg;
    } catch { /* not JSON */ }
    throw new Error(`orca ${args.slice(0, 2).join(' ')}: ${msg.split('\n')[0]}`);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Orca sends some commands to the *active* tab, so "switch tab + act" must not
// interleave between actors. All such pairs queue on this one lock.
let focusLock: Promise<unknown> = Promise.resolve();
function withFocus<T>(fn: () => Promise<T>): Promise<T> {
  const run = focusLock.then(fn, fn);
  focusLock = run.catch(() => undefined);
  return run;
}

const byTestId = (id: string) => `[data-testid="${id}"]`;

/** JS expression: the first visible element with this testID, or undefined. */
const visibleJs = (id: string) =>
  `[...document.querySelectorAll(${JSON.stringify(byTestId(id))})].find((el) => { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && !el.closest('[aria-hidden="true"]'); })`;

/** JS (page context) that finds the first *visible* element with this exact text and clicks its pressable ancestor. */
const clickTextJs = (text: string) => `(() => {
  const want = ${JSON.stringify(text)};
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[aria-hidden="true"]') && !el.closest('#__flow-panel'); };
  const els = [...document.querySelectorAll('body *')].filter((el) => el.childElementCount === 0 || el.children.length === 0);
  const hit = els.find((el) => (el.textContent || '').trim() === want && visible(el));
  if (!hit) return false;
  const target = hit.closest('[role=button],[role=link],[role=tab],[role=radio],[role=checkbox],button,a,[tabindex]') || hit;
  target.click();
  return true;
})()`;

export class Actor {
  constructor(public readonly name: string, public readonly pageId: string, public readonly baseUrl: string) {}

  /** Switch to this actor's tab and run one orca command there, atomically. */
  private act(args: string[]) {
    return withFocus(async () => {
      await orca(['browser', 'tab', 'switch', '--page', this.pageId]);
      return orca(args);
    });
  }

  /** Evaluate JS in the page and return its (JSON-decoded) value. */
  async eval<T = any>(expression: string): Promise<T> {
    const res = await orca(['browser', 'eval', '--page', this.pageId, '--expression', expression]);
    const raw = res?.result;
    if (typeof raw !== 'string') return raw as T;
    try { return JSON.parse(raw) as T; } catch { return raw as unknown as T; }
  }

  async goto(path: string) {
    // Tag the current document, navigate, then wait until a new (untagged)
    // document has loaded — goto can return before the navigation commits.
    await this.eval(`(window.__flowOld = true)`).catch(() => undefined);
    await this.act(['browser', 'goto', '--page', this.pageId, '--url', this.baseUrl + path]);
    await this.waitUntil(`!window.__flowOld && document.readyState === 'complete'`, 20_000, `page ${path} to load`);
  }

  async tap(testId: string, timeoutMs = 15_000) {
    const sel = await this.markVisible(testId, timeoutMs);
    await this.act(['browser', 'click', '--page', this.pageId, '--selector', sel]);
  }

  async fill(testId: string, value: string, timeoutMs = 15_000) {
    const sel = await this.markVisible(testId, timeoutMs);
    await this.act(['browser', 'fill', '--page', this.pageId, '--selector', sel, '--value', value]);
  }

  /** True if a visible element with this testID is on the page right now. */
  /** innerText of the visible element with this test ID ('' when missing). */
  async text(testId: string): Promise<string> {
    return this.eval<string>(`(() => { const el = ${visibleJs(testId)}; return el ? el.innerText : ''; })()`).catch(() => '');
  }

  /** Wait until the visible element's text passes `test`; returns that text. */
  async waitText(testId: string, test: (t: string) => boolean, label: string, timeoutMs = 20_000): Promise<string> {
    const end = Date.now() + timeoutMs;
    let last = '';
    while (Date.now() < end) {
      last = await this.text(testId);
      if (last && test(last)) return last;
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error(`timed out waiting for ${label}; ${testId} shows "${last.replace(/\s+/g, ' ').slice(0, 120)}"`);
  }

  async has(testId: string): Promise<boolean> {
    return this.eval<boolean>(`!!(${visibleJs(testId)})`).catch(() => false);
  }

  /**
   * The app keeps visited screens mounted but hidden, so a testID can match a
   * hidden copy too. Tag the first *visible* match and return a selector for it.
   */
  private async markVisible(testId: string, timeoutMs: number): Promise<string> {
    const tag = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    await this.waitUntil(
      `(() => { const el = ${visibleJs(testId)}; if (!el) return false; el.setAttribute('data-flow-target', ${JSON.stringify(tag)}); return true; })()`,
      timeoutMs,
      `visible element ${testId}`,
    );
    return `[data-flow-target="${tag}"]`;
  }

  /** Click the visible element whose text is exactly `text` (for controls without a testID, e.g. dialog "OK"). */
  async tapText(text: string, timeoutMs = 10_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await this.eval<boolean>(clickTextJs(text))) return;
      await sleep(300);
    }
    throw new Error(`[${this.name}] no visible "${text}" to tap`);
  }

  /** Wait until a visible element with this testID is on the page. */
  async waitFor(testId: string, timeoutMs = 15_000) {
    await this.waitUntil(`!!(${visibleJs(testId)})`, timeoutMs, `visible element ${testId}`);
  }

  /** Wait until no visible element with this testID is left. */
  async waitGone(testId: string, timeoutMs = 15_000) {
    await this.waitUntil(`!(${visibleJs(testId)})`, timeoutMs, `${testId} to go away`);
  }

  /** Wait until visible text on the page matches (string = contains, case-insensitive). */
  async see(text: string | RegExp, timeoutMs = 15_000) {
    const re = typeof text === 'string' ? new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : text;
    await this.waitUntil(
      `(() => { const p = document.getElementById('__flow-panel'); const t = document.body.innerText.replace(p ? p.innerText : '', ''); return ${re.toString()}.test(t); })()`,
      timeoutMs,
      `text ${re}`,
    );
  }

  async path(): Promise<string> {
    return this.eval<string>('location.pathname');
  }

  async waitForPath(test: (p: string) => boolean, label: string, timeoutMs = 20_000) {
    const deadline = Date.now() + timeoutMs;
    let last = '';
    while (Date.now() < deadline) {
      last = await this.path().catch(() => last);
      if (test(last)) return last;
      await sleep(400);
    }
    throw new Error(`[${this.name}] expected ${label}, still on ${last}`);
  }

  async waitUntil(js: string, timeoutMs: number, label: string) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await this.eval<boolean>(js).catch(() => false)) return;
      await sleep(300);
    }
    const where = await this.eval<string>(
      `location.pathname + ' — "' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 140) + '…"'`,
    ).catch(() => '?');
    throw new Error(`[${this.name}] timed out waiting for ${label}. Page: ${where}`);
  }

  async screenshot(): Promise<string | null> {
    const res = await this.act(['browser', 'screenshot', '--page', this.pageId]).catch(() => null);
    return res?.path || res?.screenshot?.path || null;
  }
}

export async function listTabs(): Promise<{ id: string; url: string }[]> {
  const res = await orca(['browser', 'tab', 'list']);
  const tabs = res?.tabs || res || [];
  return tabs.map((t: any) => ({ id: t.browserPageId || t.pageId || t.id, url: t.url }));
}

export async function createTab(url: string, profileId: string): Promise<string> {
  const res = await orca(['browser', 'tab', 'create', '--url', url, '--profile', profileId, '--split', 'right']);
  return res?.browserPageId || res?.pageId || res?.tab?.browserPageId || res?.id;
}
