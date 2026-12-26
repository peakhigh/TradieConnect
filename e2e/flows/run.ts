/**
 * Flow runner CLI.
 *
 *   npm run flows -- F1                 # click mode: press Next in the panel
 *   npm run flows -- F1 --mode auto     # runs by itself, stops at a failure
 *   npm run flows -- F1 --from 4        # start at step 4 (uses saved vars)
 *   npm run flows -- tabs               # show / create the actor tabs
 *   npm run flows -- reset              # clean + reseed the emulators
 *
 * Tabs: e2e/flows/.tabs.json maps each actor to an Orca browser page id. Each
 * actor needs its own browser profile so sign-ins don't share storage.
 * Emulators only: refuses to run if the app or data aren't on the emulators.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Actor, listTabs, createTab } from './lib/orca';
import { runFlow, Flow, ActorName, FlowContext } from './lib/engine';
import { assertEmulators } from './lib/emulator';
import { f1 } from './f1-onboarding';

const FLOWS: Record<string, Flow> = { F1: f1 };

const ROOT = path.resolve(__dirname, '..', '..');
const TABS_FILE = path.join(__dirname, '.tabs.json');
const RESULTS = path.join(ROOT, 'e2e', 'flow-results');
const STATE_FILE = path.join(RESULTS, 'state.json');
const BASE_URL = process.env.FLOW_BASE_URL || 'http://localhost:8086';
const ACTORS: ActorName[] = ['customer', 'tradie', 'admin'];

function arg(name: string, fallback?: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

function readJson(file: string): any {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
}

/** Make sure every actor has a live tab, each in a different browser profile. */
async function ensureTabs(needed: ActorName[]): Promise<Record<ActorName, string>> {
  const saved = readJson(TABS_FILE);
  const live = await listTabs();
  const liveIds = new Set(live.map((t) => t.id));
  const raw: any[] = (await (async () => {
    const { execFile } = await import('node:child_process');
    return new Promise<any[]>((res) => execFile('orca', ['browser', 'tab', 'list', '--json'], (_e, out) => {
      try { res(JSON.parse(out).result.tabs); } catch { res([]); }
    }));
  })());
  const usedProfiles = new Set(raw.filter((t) => Object.values(saved).includes(t.browserPageId)).map((t) => t.profileId));
  for (const actor of needed) {
    if (saved[actor] && liveIds.has(saved[actor])) continue;
    const profile = pickFreeProfile(usedProfiles);
    console.log(`Creating a tab for ${actor} (profile ${profile})…`);
    saved[actor] = await createTab(`${BASE_URL}/`, profile);
    usedProfiles.add(profile);
  }
  fs.writeFileSync(TABS_FILE, JSON.stringify(saved, null, 2));
  return saved;
}

function pickFreeProfile(used: Set<string>): string {
  const out = execFileSync('orca', ['browser', 'tab', 'profile', 'list', '--json'], { encoding: 'utf8' });
  const profiles: any[] = JSON.parse(out).result?.profiles || [];
  // Prefer the scratch "claude-pool-*" profiles so we never borrow one another project uses.
  const free =
    profiles.find((p) => /^claude-pool-/.test(p.label || '') && !used.has(p.id)) ||
    profiles.find((p) => p.scope === 'isolated' && !used.has(p.id));
  if (!free) throw new Error('No free Orca browser profile; create one with: orca browser tab profile create');
  return free.id;
}

async function main() {
  const cmd = process.argv[2];
  if (!cmd || cmd === '--help') {
    console.log(`Flows: ${Object.keys(FLOWS).join(', ')}.  Usage: npm run flows -- <flow|tabs|reset> [--mode auto|click] [--from N] [--delay ms]`);
    return;
  }

  if (cmd === 'reset') {
    execFileSync('node', ['bin/e2e-verify-isolation.js'], { cwd: ROOT, stdio: 'inherit' });
    for (const script of ['bin/data/clean.js', 'bin/data/seed.js', 'bin/data/backfillReporting.js']) {
      execFileSync('node', [script], { cwd: ROOT, stdio: 'inherit' });
    }
    fs.rmSync(STATE_FILE, { force: true });
    console.log('Emulators reset to fresh seed data.');
    return;
  }

  await assertEmulators();

  if (cmd === 'tabs') {
    console.log(await ensureTabs(ACTORS));
    return;
  }

  const flow = FLOWS[cmd.toUpperCase()];
  if (!flow) throw new Error(`Unknown flow ${cmd}. Known: ${Object.keys(FLOWS).join(', ')}`);

  const tabs = await ensureTabs(flow.actors);
  const actors = Object.fromEntries(
    flow.actors.map((a) => [a, new Actor(a, tabs[a], BASE_URL)]),
  ) as Record<ActorName, Actor>;

  fs.mkdirSync(RESULTS, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const resultsDir = path.join(RESULTS, `${flow.id}-${stamp}`);
  const ctx: FlowContext = {
    actors,
    vars: readJson(STATE_FILE),
    log: (m) => console.log(m),
  };

  console.log(`${flow.id} · ${flow.title} — ${flow.steps.length} steps, ${arg('mode', 'click')} mode. Use the panel in the browser tabs.`);
  const result = await runFlow(flow, ctx, {
    mode: (arg('mode', 'click') as 'auto' | 'click'),
    autoDelayMs: Number(arg('delay', '1500')),
    fromStep: Number(arg('from', '1')),
    resultsDir,
  });
  fs.writeFileSync(STATE_FILE, JSON.stringify(ctx.vars, null, 2));
  console.log(`\n${result.toUpperCase()} — report: ${path.relative(ROOT, path.join(resultsDir, 'report.md'))}`);
  process.exit(result === 'failed' ? 1 : 0);
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
