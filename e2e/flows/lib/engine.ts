/**
 * Flow engine: runs a flow's steps across actor tabs, shows each step in the
 * injected panel, and waits for Next (click mode) or a short pause (auto mode).
 * A failed step drops back to click mode and offers Retry / Skip / Stop.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Actor } from './orca';
import { renderPanelJs, takeCommandsJs, PanelState, PanelStatus } from './panel';

export type ActorName = 'customer' | 'tradie' | 'admin';

export interface FlowContext {
  actors: Record<ActorName, Actor>;
  /** Values shared between steps and, via state.json, between chained flows. */
  vars: Record<string, any>;
  log: (msg: string) => void;
}

export interface Step {
  name: string;
  actor: ActorName;
  /** One line shown in the panel before the step runs. */
  describe: string;
  /** Performs the actions and checks; throw to fail the step. Return text to show as the result detail. */
  run: (ctx: FlowContext) => Promise<string | void>;
}

export interface Flow {
  id: string;
  title: string;
  actors: ActorName[];
  steps: Step[];
}

type Command = 'next' | 'skip' | 'retry' | 'stop' | 'auto' | 'click';

export interface RunOptions {
  mode: 'auto' | 'click';
  autoDelayMs: number;
  fromStep: number;
  resultsDir: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const LABEL: Record<ActorName, string> = { customer: 'Customer', tradie: 'Tradie', admin: 'Admin' };

export type RunResult = 'passed' | 'failed' | 'stopped';

export async function runFlow(flow: Flow, ctx: FlowContext, opts: RunOptions): Promise<RunResult> {
  let mode = opts.mode;
  const total = flow.steps.length;
  const results: { step: number; name: string; actor: string; ok: boolean | null; detail: string; ms: number; shot?: string }[] = [];
  let last: PanelState['last'];
  fs.mkdirSync(opts.resultsDir, { recursive: true });

  const render = async (i: number, status: PanelStatus, message?: string) => {
    const step = flow.steps[Math.min(i, total - 1)];
    await Promise.all(
      flow.actors.map((name) => {
        const role = status === 'done' || status === 'stopped' ? 'idle' : name === step.actor ? 'acting' : 'waiting';
        const state: PanelState = {
          flow: `${flow.id} · ${flow.title}`,
          actor: LABEL[name],
          step: Math.min(i + 1, total),
          total,
          stepName: step.name,
          describe: step.describe,
          role,
          waitingFor: LABEL[step.actor],
          mode,
          status: role === 'waiting' && status === 'running' ? 'ready' : status,
          message,
          last,
        };
        return ctx.actors[name].eval(renderPanelJs(state)).catch(() => undefined);
      }),
    );
  };

  /** Commands pressed in any tab since the last poll. */
  const poll = async (): Promise<Command[]> => {
    const lists = await Promise.all(flow.actors.map((n) => ctx.actors[n].eval<Command[]>(takeCommandsJs).catch(() => [])));
    return lists.flat().filter(Boolean);
  };

  /** Wait for the person (click mode) or a short pause (auto mode). Returns the command to act on. */
  const waitForGo = async (i: number, status: PanelStatus, message?: string): Promise<Command> => {
    await render(i, status, message);
    const autoAt = Date.now() + opts.autoDelayMs;
    for (;;) {
      for (const cmd of await poll()) {
        if (cmd === 'auto' || cmd === 'click') {
          mode = cmd;
          ctx.log(`mode → ${mode}`);
          await render(i, status, message);
          if (mode === 'auto' && status === 'ready') return 'next';
          continue;
        }
        return cmd;
      }
      if (mode === 'auto' && status === 'ready' && Date.now() >= autoAt) return 'next';
      await sleep(350);
    }
  };

  let i = Math.max(0, opts.fromStep - 1);
  while (i < total) {
    const step = flow.steps[i];
    const cmd = await waitForGo(i, 'ready');
    if (cmd === 'stop') return finish('stopped', 'Stopped by you.');
    if (cmd === 'skip') {
      results.push({ step: i + 1, name: step.name, actor: step.actor, ok: null, detail: 'skipped', ms: 0 });
      last = { name: step.name, ok: true, detail: 'skipped' };
      ctx.log(`- ${i + 1}. ${step.name}: skipped`);
      i++;
      continue;
    }

    // Run, then on failure offer Retry / Skip / Stop (and drop to click mode).
    for (;;) {
      await render(i, 'running');
      ctx.log(`▶ ${i + 1}/${total} [${step.actor}] ${step.name}`);
      const started = Date.now();
      try {
        const detail = (await step.run(ctx)) || '';
        const ms = Date.now() - started;
        const shot = await saveShot(ctx.actors[step.actor], opts.resultsDir, i + 1);
        results.push({ step: i + 1, name: step.name, actor: step.actor, ok: true, detail, ms, shot });
        last = { name: step.name, ok: true, detail };
        ctx.log(`  ✓ ${detail || 'ok'} (${(ms / 1000).toFixed(1)}s)`);
        i++;
        break;
      } catch (e: any) {
        const msg = String(e?.message || e).slice(0, 400);
        ctx.log(`  ✗ ${msg}`);
        mode = 'click';
        const next = await waitForGo(i, 'failed', msg);
        if (next === 'retry' || next === 'next') continue;
        const shot = await saveShot(ctx.actors[step.actor], opts.resultsDir, i + 1);
        results.push({ step: i + 1, name: step.name, actor: step.actor, ok: false, detail: msg, ms: Date.now() - started, shot });
        last = { name: step.name, ok: false, detail: msg };
        if (next === 'stop') return finish('failed', `Stopped after step ${i + 1} failed.`);
        i++; // skip
        break;
      }
    }
  }
  return finish(results.every((r) => r.ok !== false) ? 'passed' : 'failed');

  async function finish(result: RunResult, message?: string): Promise<RunResult> {
    await render(total, result === 'passed' ? 'done' : 'stopped', message || (result === 'failed' ? 'Some steps failed — see the report.' : undefined));
    writeReport(flow, results, opts.resultsDir, result, message);
    return result;
  }
}

async function saveShot(actor: Actor, dir: string, step: number): Promise<string | undefined> {
  const tmp = await actor.screenshot().catch(() => null);
  if (!tmp || !fs.existsSync(tmp)) return undefined;
  const dest = path.join(dir, `step-${String(step).padStart(2, '0')}-${actor.name}.png`);
  fs.copyFileSync(tmp, dest);
  return path.basename(dest);
}

function writeReport(flow: Flow, results: any[], dir: string, result: RunResult, message?: string) {
  const lines = [
    `# ${flow.id} · ${flow.title}`,
    '',
    `Result: **${result.toUpperCase()}**${message ? ` — ${message}` : ''}  `,
    `Run at: ${new Date().toISOString()}`,
    '',
    '| # | Step | Actor | Result | Time | Screenshot |',
    '|---|---|---|---|---|---|',
    ...results.map((r) =>
      `| ${r.step} | ${r.name} | ${r.actor} | ${r.ok === null ? '– skipped' : r.ok ? '✓ ' : '✗ '}${String(r.detail || '').replace(/\|/g, '/')} | ${(r.ms / 1000).toFixed(1)}s | ${r.shot ? `![](${r.shot})` : ''} |`,
    ),
    '',
  ];
  fs.writeFileSync(path.join(dir, 'report.md'), lines.join('\n'));
}
