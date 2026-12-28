/**
 * Reporting v2 — keeps tradieAreaStats and the monthly area buckets in step
 * with the jobs.
 *
 * Whenever a job or one of its quotes changes in a way reports care about, the
 * job's contribution is recomputed from source (the job + its quotes, usually
 * under 10 docs) and only the difference from the stored contribution
 * (reportingJobFacts/{jobId}) is applied, in one transaction. That makes it
 * exact, idempotent and safe to re-run — running it over every job IS the
 * backfill.
 */
import { firestore, https } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { jobFacts, diffContrib, countsOnly, Counts, QuoteIn } from './facts';

const db = admin.firestore();
const FACTS = 'reportingJobFacts';

export async function syncJobFacts(requestId: string): Promise<{ changedDocs: number }> {
  return db.runTransaction(async (tx) => {
    const factsRef = db.collection(FACTS).doc(requestId);
    const reqRef = db.collection('serviceRequests').doc(requestId);
    const quotesQuery = db.collection('quotes').where('serviceRequestId', '==', requestId);
    const [factsSnap, reqSnap, quotesSnap] = await Promise.all([
      tx.get(factsRef),
      tx.get(reqRef),
      tx.get(quotesQuery),
    ]);

    const quotes: QuoteIn[] = quotesSnap.docs.map((d) => ({ id: d.id, data: d.data() }));
    const next = jobFacts(reqSnap.exists ? (reqSnap.data() as any) : null, quotes);
    const prev: Record<string, Counts> = (factsSnap.data()?.contrib as any) || {};
    const changes = diffContrib(prev, next);
    if (changes.length === 0 && factsSnap.exists) return { changedDocs: 0 };

    for (const { key, target, delta } of changes) {
      const [col, id] = key.split('|');
      const inc: Record<string, any> = {};
      for (const [f, v] of Object.entries(delta)) inc[f] = FieldValue.increment(v);
      tx.set(db.collection(col).doc(id), { ...(target?.base || {}), ...inc, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    }
    if (Object.keys(next).length === 0) {
      tx.delete(factsRef);
    } else {
      // Plain set (not merge) so keys that dropped out are removed.
      tx.set(factsRef, { contrib: countsOnly(next), updatedAt: FieldValue.serverTimestamp() });
    }
    return { changedDocs: changes.length };
  });
}

// Fields whose change can move a report figure. Other writes (intelligence,
// unread counters, views…) are ignored so they cost nothing here.
const REQUEST_FIELDS = ['status', 'postcode', 'suburb', 'state', 'trades', 'finalPrice', 'completedAt', 'expiredAt', 'createdAt'];
const QUOTE_FIELDS = ['status', 'totalPrice', 'tradieId', 'serviceRequestId', 'refundedAt', 'unlockAmount', 'acceptedAt', 'quotedAt', 'unlockedAt'];

const same = (a: any, b: any) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const changed = (before: any, after: any, fields: string[]) =>
  !before || !after || fields.some((f) => !same(before[f], after[f]));

export const reportingOnRequestWrite = firestore.onDocumentWritten('serviceRequests/{requestId}', async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!changed(before, after, REQUEST_FIELDS)) return;
  await syncJobFacts(event.params.requestId);
});

export const reportingOnQuoteWrite = firestore.onDocumentWritten('quotes/{quoteId}', async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!changed(before, after, QUOTE_FIELDS)) return;
  const ids = new Set<string>([before?.serviceRequestId, after?.serviceRequestId].filter(Boolean));
  for (const id of ids) await syncJobFacts(id);
});

/**
 * Admin only. Runs the sync over every job: the one-off backfill, and a repair
 * tool. Dry run by default: it reports how many jobs would change.
 * Input: { dryRun?: boolean (default true), limit?: number }
 */
export const adminBackfillReportingV2 = https.onCall({ timeoutSeconds: 540 }, async (request) => {
  if (!request.auth) throw new https.HttpsError('unauthenticated', 'User must be authenticated');
  const me = await db.collection('users').doc(request.auth.uid).get();
  if (me.data()?.userType !== 'admin') throw new https.HttpsError('permission-denied', 'Admin access required');

  const dryRun = request.data?.dryRun !== false;
  const limit = Math.min(Number(request.data?.limit) || 100_000, 100_000);
  const reqs = await db.collection('serviceRequests').select().limit(limit).get();

  let jobs = 0;
  let jobsChanged = 0;
  let docsChanged = 0;
  for (const r of reqs.docs) {
    jobs += 1;
    if (dryRun) {
      const [factsSnap, reqSnap, quotesSnap] = await Promise.all([
        db.collection(FACTS).doc(r.id).get(),
        r.ref.get(),
        db.collection('quotes').where('serviceRequestId', '==', r.id).get(),
      ]);
      const next = jobFacts(reqSnap.data() as any, quotesSnap.docs.map((d) => ({ id: d.id, data: d.data() })));
      const n = diffContrib((factsSnap.data()?.contrib as any) || {}, next).length;
      if (n) { jobsChanged += 1; docsChanged += n; }
    } else {
      const { changedDocs } = await syncJobFacts(r.id);
      if (changedDocs) { jobsChanged += 1; docsChanged += changedDocs; }
    }
  }
  return { dryRun, jobs, jobsChanged, docsChanged };
});
