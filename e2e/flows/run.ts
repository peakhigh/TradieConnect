/**
 * Flow runner CLI.
 *
 *   npm run flows -- F1                 # click mode: press Next in the panel
 *   npm run flows -- F1 F2              # several flows in a row
 *   npm run flows -- all                # F1 to F6
 *   npm run flows -- F1 --mode auto     # runs by itself, drops to click mode on a failure
 *   npm run flows -- F1 --from 4        # resume at step 4 in the existing tabs
 *   npm run flows -- F1 --reuse         # keep the tabs from the last run
 *   npm run flows -- close              # close the runner's tabs
 *   npm run flows -- reset              # clean + reseed the emulators
 *
 * Tabs: the first flow of a run gets fresh tabs (new isolated browser profile
 * per actor); later flows reuse those tabs, reopening any that were closed.
 * Emulators only: refuses to run if the app or data aren't on the emulators.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Actor } from './lib/orca';
import { runFlow, Flow, ActorName, FlowContext, RunResult } from './lib/engine';
import { assertEmulators } from './lib/emulator';
import { prepareTabs, closeTabs } from './lib/tabs';
import { f1 } from './f1-onboarding';
import { f2 } from './f2-job-to-quote';
import { f3 } from './f3-hire-and-chat';
import { f4 } from './f4-finish-and-review';
import { f5 } from './f5-money-and-edge-cases';
import { f6 } from './f6-reports';

const FLOWS: Record<string, Flow> = { F1: f1, F2: f2, F3: f3, F4: f4, F5: f5, F6: f6 };

const ROOT = path.resolve(__dirname, '..', '..');
const RESULTS = path.join(ROOT, 'e2e', 'flow-results');
const STATE_FILE = path.join(RESULTS, 'state.json');
const BASE_URL = process.env.FLOW_BASE_URL || 'http://localhost:8086';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
function opt(name: string, fallback: string) {
  const i = args.indexOf(`--${name}`);
  return i > -1 && args[i + 1] ? args[i + 1] : fallback;
}
/** Positional words (flow ids or commands), skipping option values. */
const words = args.filter((a, i) => !a.startsWith('--') && !['--mode', '--from', '--delay'].includes(args[i - 1]));

function readJson(file: string): any {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
}

/** Wait until each tab has loaded the app (so the panel can be drawn). */
async function waitForApp(actors: Actor[]) {
  await Promise.all(actors.map((a) => a.waitUntil(`document.readyState === 'complete' && !!document.getElementById('root')`, 45_000, 'the app to load')));
}

async function main() {
  if (!words.length || flag('help')) {
    console.log(`Flows: ${Object.keys(FLOWS).join(', ')}.\nUsage: npm run flows -- <flow...|close|reset> [--mode auto|click] [--from N] [--reuse] [--delay ms]`);
    return;
  }

  if (words[0] === 'reset') {
    execFileSync('node', ['bin/e2e-verify-isolation.js'], { cwd: ROOT, stdio: 'inherit' });
    for (const script of ['bin/data/clean.js', 'bin/data/seed.js', 'bin/data/backfillReporting.js']) {
      execFileSync('node', [script], { cwd: ROOT, stdio: 'inherit' });
    }
    fs.rmSync(STATE_FILE, { force: true });
    console.log('Emulators reset to fresh seed data.');
    return;
  }

  if (words[0] === 'close') {
    await closeTabs();
    console.log('Closed the runner tabs.');
    return;
  }

  const ids = words[0].toLowerCase() === 'all' ? Object.keys(FLOWS) : words;
  const flows = ids.map((w) => {
    const f = FLOWS[w.toUpperCase()];
    if (!f) throw new Error(`Unknown flow ${w}. Known: ${Object.keys(FLOWS).join(', ')}`);
    return f;
  });

  await assertEmulators();
  fs.mkdirSync(RESULTS, { recursive: true });

  const resuming = opt('from', '') !== '';
  // Resuming needs the sign-ins already in the tabs, so it never starts fresh.
  let tabMode: 'fresh' | 'reuse' = flag('reuse') || resuming ? 'reuse' : 'fresh';
  // Accounts and ids from earlier runs, so a later flow can run on its own.
  const vars = readJson(STATE_FILE);
  const mode = opt('mode', 'click') as 'auto' | 'click';
  let result: RunResult = 'passed';

  for (const [n, flow] of flows.entries()) {
    const tabs = await prepareTabs(flow.actors, BASE_URL, tabMode);
    tabMode = 'reuse'; // second flow onwards: keep the tabs that are still open
    const actors = Object.fromEntries(flow.actors.map((a) => [a, new Actor(a, tabs[a], BASE_URL)])) as Record<ActorName, Actor>;
    await waitForApp(Object.values(actors));

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const resultsDir = path.join(RESULTS, `${flow.id}-${stamp}`);
    const ctx: FlowContext = { actors, vars, log: (m) => console.log(m) };

    console.log(`\n${flow.id} · ${flow.title} — ${flow.steps.length} steps, ${mode} mode. Use the panel in the browser tabs.`);
    result = await runFlow(flow, ctx, {
      mode,
      autoDelayMs: Number(opt('delay', '1500')),
      fromStep: n === 0 ? Number(opt('from', '1')) : 1,
      resultsDir,
    });
    fs.writeFileSync(STATE_FILE, JSON.stringify(vars, null, 2));
    console.log(`${flow.id}: ${result.toUpperCase()} — report: ${path.relative(ROOT, path.join(resultsDir, 'report.md'))}`);
    if (result !== 'passed') break;
  }
  process.exit(result === 'failed' ? 1 : 0);
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
