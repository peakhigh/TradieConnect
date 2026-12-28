/**
 * Browser tabs for flow actors.
 *
 * - fresh: close the tabs this runner opened last time, delete their
 *   profiles, and open new tabs, each in a brand-new isolated profile (no
 *   leftover sign-ins or storage).
 * - reuse: keep this runner's tabs that are still open; open new ones only
 *   for actors whose tab is gone.
 *
 * Only tabs and profiles recorded in .tabs.json (i.e. created here) are ever
 * closed or deleted, never the user's own tabs or another session's.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { ActorName } from './engine';

const run = promisify(execFile);
const STATE = path.join(__dirname, '..', '.tabs.json');

interface TabsState {
  version: 2;
  tabs: Partial<Record<ActorName, string>>; // browserPageId
  profiles: Partial<Record<ActorName, string>>; // profile id
}

async function orca(args: string[]): Promise<any> {
  const { stdout } = await run('orca', [...args, '--json'], { timeout: 60_000 });
  const parsed = JSON.parse(stdout);
  if (parsed.ok === false) throw new Error(parsed.error?.message || 'orca failed');
  return parsed.result;
}

function load(): TabsState {
  try {
    const s = JSON.parse(fs.readFileSync(STATE, 'utf8'));
    // Older files listed the user's own tabs; never treat those as ours.
    if (s.version === 2) return s;
  } catch { /* none yet */ }
  return { version: 2, tabs: {}, profiles: {} };
}

const save = (s: TabsState) => fs.writeFileSync(STATE, JSON.stringify(s, null, 2));

async function openPageIds(): Promise<Set<string>> {
  const res = await orca(['browser', 'tab', 'list']);
  return new Set((res.tabs || []).map((t: any) => t.browserPageId));
}

async function openTab(actor: ActorName, baseUrl: string, state: TabsState) {
  const label = `flows · ${actor} · ${new Date().toISOString().slice(5, 16).replace('T', ' ')}`;
  const profile = (await orca(['browser', 'tab', 'profile', 'create', '--label', label, '--scope', 'isolated'])).profile.id;
  state.profiles[actor] = profile;
  save(state); // record before creating the tab so a crash can still clean up
  const res = await orca(['browser', 'tab', 'create', '--url', `${baseUrl}/`, '--profile', profile, '--split', 'right']);
  const pageId = res.browserPageId || res.pageId || res.tab?.browserPageId;
  if (!pageId) throw new Error(`could not open a tab for ${actor}`);
  state.tabs[actor] = pageId;
  save(state);
}

async function closeOurs(state: TabsState) {
  const open = await openPageIds();
  for (const pageId of Object.values(state.tabs)) {
    if (pageId && open.has(pageId)) await orca(['browser', 'tab', 'close', '--page', pageId]).catch(() => undefined);
  }
  for (const profile of Object.values(state.profiles)) {
    if (profile) await orca(['browser', 'tab', 'profile', 'delete', '--profile', profile]).catch(() => undefined);
  }
  state.tabs = {};
  state.profiles = {};
  save(state);
}

/** Tabs for `actors`, opened fresh or reused. Returns actor → browserPageId. */
export async function prepareTabs(actors: ActorName[], baseUrl: string, mode: 'fresh' | 'reuse'): Promise<Record<ActorName, string>> {
  const state = load();
  if (mode === 'fresh') await closeOurs(state);

  const open = await openPageIds();
  for (const actor of actors) {
    const pageId = state.tabs[actor];
    if (pageId && open.has(pageId)) continue;
    // Tab gone: drop its old profile too, then open a new one.
    if (state.profiles[actor]) await orca(['browser', 'tab', 'profile', 'delete', '--profile', state.profiles[actor]!]).catch(() => undefined);
    console.log(`Opening a fresh tab for ${actor}…`);
    await openTab(actor, baseUrl, state);
  }
  return state.tabs as Record<ActorName, string>;
}

/** Close every tab and profile the runner opened. */
export async function closeTabs() {
  await closeOurs(load());
}
