#!/usr/bin/env node
/**
 * Reporting v2 admin tasks, run with your own Google credentials
 * (`gcloud auth application-default login`), using the same code as the
 * Cloud Functions (functions/lib — run `npm run build` in functions/ first).
 *
 *   node bin/data/reportingV2.js --project <id> backfill           # dry run: what would change
 *   node bin/data/reportingV2.js --project <id> backfill --apply   # write the stats
 *   node bin/data/reportingV2.js --project <id> build              # ranks + state/AU totals now
 *   node bin/data/reportingV2.js --project <id> enable [--off]     # config/reporting.v2Enabled
 *
 * Writes ONLY report stats (tradieAreaStats, reportingJobFacts, monthly
 * suburbTradeStats, leaderboards, regionStats) and config/reporting. It reads
 * jobs and quotes but never changes users, jobs, quotes or money.
 * Set FIRESTORE_EMULATOR_HOST to run against the emulator instead.
 */
const path = require('path');
const admin = require(path.join(__dirname, '..', '..', 'functions', 'node_modules', 'firebase-admin'));

const args = process.argv.slice(2);
const pi = args.indexOf('--project');
const projectId = pi >= 0 ? args[pi + 1] : null;
const cmd = args.find((a, i) => !a.startsWith('--') && (pi < 0 || i !== pi + 1));
const apply = args.includes('--apply');

if (!projectId || !['backfill', 'build', 'enable'].includes(cmd)) {
  console.error('Usage: node bin/data/reportingV2.js --project <id> backfill [--apply] | build | enable [--off]');
  process.exit(1);
}
admin.initializeApp({ projectId });
const lib = path.join(__dirname, '..', '..', 'functions', 'lib', 'modules', 'reporting', 'v2');
const { syncJobFacts } = require(path.join(lib, 'sync'));
const { jobFacts, diffContrib } = require(path.join(lib, 'facts'));
const { buildReportingV2 } = require(path.join(lib, 'nightly'));
const db = admin.firestore();
const target = process.env.FIRESTORE_EMULATOR_HOST ? `emulator ${process.env.FIRESTORE_EMULATOR_HOST}` : `project ${projectId}`;

async function backfill() {
  console.log(`${apply ? 'Backfilling' : 'Dry run (add --apply to write)'} on ${target}…`);
  const reqs = await db.collection('serviceRequests').select().get();
  let changedJobs = 0;
  let changedDocs = 0;
  for (const r of reqs.docs) {
    let n;
    if (apply) {
      n = (await syncJobFacts(r.id)).changedDocs;
    } else {
      const [facts, req, quotes] = await Promise.all([
        db.collection('reportingJobFacts').doc(r.id).get(),
        r.ref.get(),
        db.collection('quotes').where('serviceRequestId', '==', r.id).get(),
      ]);
      n = diffContrib(facts.data()?.contrib || {}, jobFacts(req.data(), quotes.docs.map((d) => ({ id: d.id, data: d.data() })))).length;
    }
    if (n) { changedJobs += 1; changedDocs += n; }
  }
  console.log(`${reqs.size} jobs; ${changedJobs} ${apply ? 'updated' : 'would change'} (${changedDocs} stats docs).`);
}

async function main() {
  if (cmd === 'backfill') return backfill();
  if (cmd === 'build') {
    console.log(`Building ranks and state/AU totals on ${target}…`);
    console.log(await buildReportingV2());
    return;
  }
  const on = !args.includes('--off');
  await db.collection('config').doc('reporting').set(
    { v2Enabled: on, minJobs: 5, minQuotingTradies: 3, minRankTradies: 3, minLosses: 3 },
    { merge: true }
  );
  console.log(`Reporting v2 ${on ? 'ON' : 'OFF'} on ${target}.`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
