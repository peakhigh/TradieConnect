import { https } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { requireAdmin } from './adminActions';

/**
 * Admin lists: all users, wallet transactions and a platform activity feed.
 * Admin only; every list is paged server-side with a cursor and a limit.
 *
 * Privacy: admins may see phone numbers. Addresses (street address, the
 * customer address shared after hiring) are never returned here.
 */

const db = admin.firestore();

const USER_TYPES = ['customer', 'tradie', 'admin'] as const;
const USER_STATUSES = ['active', 'suspended'] as const;
export const TXN_TYPES = ['recharge', 'unlock', 'refund', 'earning', 'commission', 'bonus'] as const;

/** Most docs one name search may read per call before it hands back a cursor. */
const MAX_NAME_SCAN = 1000;

function pageSizeOf(value: unknown, fallback: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : fallback;
  return Math.min(Math.max(n, 1), max);
}

function millis(value: any): number | null {
  if (!value) return null;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  const n = new Date(value).getTime();
  return Number.isFinite(n) ? n : null;
}

function nameOf(u: FirebaseFirestore.DocumentData | undefined): string {
  if (!u) return 'Unknown user';
  const full = `${u.firstName || ''} ${u.lastName || ''}`.trim();
  return u.displayName || full || u.businessName || 'Unnamed user';
}

/** Loads names and roles for a set of user ids in one batched read. */
async function userLookup(ids: Iterable<string>): Promise<Map<string, { name: string; userType: string }>> {
  const unique = Array.from(new Set(Array.from(ids).filter(Boolean)));
  const out = new Map<string, { name: string; userType: string }>();
  if (unique.length === 0) return out;
  const snaps = await db.getAll(...unique.map((id) => db.collection('users').doc(id)));
  for (const s of snaps) {
    out.set(s.id, s.exists ? { name: nameOf(s.data()), userType: s.data()?.userType || '' } : { name: 'Deleted user', userType: '' });
  }
  return out;
}

async function cursorDoc(collection: string, id: unknown) {
  if (id == null || id === '') return null;
  if (typeof id !== 'string') throw new https.HttpsError('invalid-argument', 'cursor must be a string');
  const snap = await db.collection(collection).doc(id).get();
  if (!snap.exists) throw new https.HttpsError('invalid-argument', 'The list changed; reload and try again');
  return snap;
}

// ---------------------------------------------------------------- users

export interface AdminUserRow {
  id: string;
  name: string;
  businessName: string | null;
  userType: string;
  status: 'active' | 'suspended';
  isApproved: boolean | null;
  onboardingCompleted: boolean | null;
  phoneNumber: string | null;
  walletBalance: number | null;
  createdAt: number | null;
}

function toUserRow(doc: FirebaseFirestore.DocumentSnapshot): AdminUserRow {
  const u = doc.data() || {};
  return {
    id: doc.id,
    name: nameOf(u),
    businessName: u.businessName || null,
    userType: u.userType || 'customer',
    status: u.status === 'suspended' ? 'suspended' : 'active',
    isApproved: typeof u.isApproved === 'boolean' ? u.isApproved : null,
    onboardingCompleted: typeof u.onboardingCompleted === 'boolean' ? u.onboardingCompleted : null,
    phoneNumber: u.phoneNumber || u.phone || null,
    walletBalance: typeof u.walletBalance === 'number' ? u.walletBalance : null,
    createdAt: millis(u.createdAt),
  };
}

/** Phone forms to try for a typed number: as typed, local (0…) and +61. */
function phoneCandidates(raw: string): string[] {
  const digits = raw.replace(/[^\d]/g, '');
  const set = new Set<string>();
  if (raw.trim().startsWith('+')) set.add('+' + digits);
  if (digits.startsWith('61')) {
    set.add('+' + digits);
    set.add('0' + digits.slice(2));
  } else if (digits.startsWith('0')) {
    set.add(digits);
    set.add('+61' + digits.slice(1));
  } else {
    set.add(digits);
    set.add('0' + digits);
    set.add('+61' + digits);
  }
  return Array.from(set);
}

/**
 * adminListUsers — every user, newest first, with search and filters.
 * data: { search?, userType?, status?, cursor?, limit? }
 *  - A search of digits is a phone prefix search (one indexed range query
 *    per phone format; returns up to 50, no further pages).
 *  - Any other search matches name / business name. Firestore has no
 *    substring search, so this reads users page by page (newest first, at
 *    most 1000 per call) and returns the matches plus a cursor to continue.
 *  - Without a search it is a plain indexed, cursor-paged query.
 */
export const adminListUsers = https.onCall(async (request) => {
  await requireAdmin(request);
  const data = (request.data || {}) as Record<string, unknown>;
  const pageSize = pageSizeOf(data.limit, 25, 50);
  const search = typeof data.search === 'string' ? data.search.trim() : '';
  const userType = USER_TYPES.includes(data.userType as any) ? (data.userType as string) : null;
  const status = USER_STATUSES.includes(data.status as any) ? (data.status as string) : null;

  const keep = (row: AdminUserRow) =>
    (!userType || row.userType === userType) && (!status || row.status === status);

  // Phone search.
  if (search && /^\+?[\d\s()-]{3,}$/.test(search)) {
    const snaps = await Promise.all(
      phoneCandidates(search).map((p) =>
        db.collection('users').where('phoneNumber', '>=', p).where('phoneNumber', '<=', p + '\uf8ff').limit(50).get()
      )
    );
    const seen = new Map<string, AdminUserRow>();
    for (const s of snaps) for (const d of s.docs) if (!seen.has(d.id)) seen.set(d.id, toUserRow(d));
    const users = Array.from(seen.values()).filter(keep)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return { users, nextCursor: null, scanned: snaps.reduce((n, s) => n + s.size, 0) };
  }

  let base: FirebaseFirestore.Query = db.collection('users');
  if (userType) base = base.where('userType', '==', userType);
  // Users created before the status field existed have none and count as
  // active, so only "suspended" can be an indexed equality filter.
  if (status === 'suspended') base = base.where('status', '==', 'suspended');
  base = base.orderBy('createdAt', 'desc');

  const needle = search.toLowerCase();
  const memFilter = !!needle || status === 'active';
  const chunk = memFilter ? 200 : pageSize;
  const users: AdminUserRow[] = [];
  let after = await cursorDoc('users', data.cursor);
  let scanned = 0;
  let nextCursor: string | null = null;

  for (;;) {
    let q = base.limit(chunk);
    if (after) q = q.startAfter(after);
    const snap = await q.get();
    let stoppedEarly = false;
    for (const d of snap.docs) {
      scanned++;
      after = d;
      const row = toUserRow(d);
      const hay = `${row.name} ${row.businessName || ''}`.toLowerCase();
      if (keep(row) && (!needle || hay.includes(needle))) users.push(row);
      if (users.length >= pageSize) {
        stoppedEarly = true;
        break;
      }
    }
    const exhausted = !stoppedEarly && snap.size < chunk;
    if (exhausted) {
      nextCursor = null;
      break;
    }
    if (users.length >= pageSize || scanned >= MAX_NAME_SCAN) {
      nextCursor = after ? after.id : null;
      break;
    }
  }

  return { users, nextCursor, scanned };
});

// ---------------------------------------------------------- transactions

export interface AdminTransactionRow {
  id: string;
  type: string;
  amount: number;
  description: string;
  status: string;
  userId: string;
  userName: string;
  userType: string;
  serviceRequestId: string | null;
  createdAt: number | null;
}

/**
 * adminListTransactions — wallet transactions, newest first.
 * data: { type?, userId?, cursor?, limit? }
 */
export const adminListTransactions = https.onCall(async (request) => {
  await requireAdmin(request);
  const data = (request.data || {}) as Record<string, unknown>;
  const pageSize = pageSizeOf(data.limit, 25, 100);
  const type = TXN_TYPES.includes(data.type as any) ? (data.type as string) : null;
  const userId = typeof data.userId === 'string' && data.userId ? data.userId : null;

  let q: FirebaseFirestore.Query = db.collection('walletTransactions');
  if (userId) q = q.where('userId', '==', userId);
  if (type) q = q.where('type', '==', type);
  q = q.orderBy('createdAt', 'desc');
  const after = await cursorDoc('walletTransactions', data.cursor);
  if (after) q = q.startAfter(after);

  const snap = await q.limit(pageSize + 1).get();
  const docs = snap.docs.slice(0, pageSize);
  const users = await userLookup(docs.map((d) => d.data().userId));

  const transactions: AdminTransactionRow[] = docs.map((d) => {
    const t = d.data();
    const u = users.get(t.userId);
    return {
      id: d.id,
      type: t.type || 'unknown',
      amount: typeof t.amount === 'number' ? t.amount : 0,
      description: t.description || '',
      status: t.status || 'completed',
      userId: t.userId || '',
      userName: u?.name || 'Unknown user',
      userType: u?.userType || '',
      serviceRequestId: t.serviceRequestId || (t.type === 'unlock' ? t.referenceId || null : null),
      createdAt: millis(t.createdAt),
    };
  });

  return {
    transactions,
    nextCursor: snap.size > pageSize ? docs[docs.length - 1].id : null,
  };
});

// ------------------------------------------------------------ activity

export type ActivityKind = 'job_posted' | 'unlock' | 'quote' | 'hire' | 'completion' | 'payment';

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  at: number;
  /** Who did it (customer for jobs/hires/completions, tradie otherwise). */
  actorId: string;
  actorName: string;
  /** The other party, when there is one. */
  otherId: string | null;
  otherName: string | null;
  trades: string[];
  /** Suburb or postcode of the job (never the street address). */
  area: string | null;
  amount: number | null;
  /** For payments: recharge, earning or refund. */
  subtype: string | null;
  serviceRequestId: string | null;
}

/**
 * adminListActivity — one feed, newest first, of jobs posted, unlocks,
 * quotes, hires, completions and wallet payments across the platform.
 * data: { before?: millis, limit? }. Each source is queried with the same
 * time cursor and limit, then merged; nextBefore pages further back.
 */
export const adminListActivity = https.onCall(async (request) => {
  await requireAdmin(request);
  const data = (request.data || {}) as Record<string, unknown>;
  const pageSize = pageSizeOf(data.limit, 30, 60);
  const beforeMs = typeof data.before === 'number' && Number.isFinite(data.before)
    ? data.before
    : Date.now() + 24 * 3600 * 1000; // a day ahead: covers server clock skew
  const before = Timestamp.fromMillis(beforeMs);

  // A range on the ordering field also drops docs where the field is null.
  const recent = (q: FirebaseFirestore.Query, field: string) =>
    q.where(field, '<', before).orderBy(field, 'desc').limit(pageSize).get();

  const requests = db.collection('serviceRequests');
  const quotes = db.collection('quotes');
  const txns = db.collection('walletTransactions');

  const [posted, completed, quoted, hired, unlocks, payments] = await Promise.all([
    recent(requests, 'createdAt'),
    recent(requests, 'completedAt'),
    recent(quotes, 'quotedAt'),
    recent(quotes, 'acceptedAt'),
    // Unlocks from the quote doc each unlock creates: it carries the job's
    // trades, area and customer (the wallet debit only has the tradie).
    recent(quotes, 'unlockedAt'),
    recent(txns.where('type', 'in', ['recharge', 'earning', 'refund']), 'createdAt'),
  ]);

  const area = (d: FirebaseFirestore.DocumentData) => d.suburb || d.postcode || null;
  const items: ActivityItem[] = [];
  const blank = { otherId: null, otherName: null, trades: [] as string[], area: null, amount: null, subtype: null, serviceRequestId: null };

  for (const d of posted.docs) {
    const r = d.data();
    items.push({ ...blank, id: `job_${d.id}`, kind: 'job_posted', at: millis(r.createdAt) || 0, actorId: r.customerId || '', actorName: '',
      trades: r.trades || [], area: area(r), serviceRequestId: d.id });
  }
  for (const d of completed.docs) {
    const r = d.data();
    items.push({ ...blank, id: `done_${d.id}`, kind: 'completion', at: millis(r.completedAt) || 0, actorId: r.customerId || '', actorName: '',
      otherId: r.acceptedTradieId || r.assignedTradieId || null, trades: r.trades || [], area: area(r),
      amount: typeof r.finalPrice === 'number' ? r.finalPrice : null, serviceRequestId: d.id });
  }
  for (const d of quoted.docs) {
    const q = d.data();
    items.push({ ...blank, id: `quote_${d.id}`, kind: 'quote', at: millis(q.quotedAt) || 0, actorId: q.tradieId || '', actorName: '',
      otherId: q.customerId || null, trades: q.trades || [], area: area(q),
      amount: typeof q.totalPrice === 'number' ? q.totalPrice : typeof q.amount === 'number' ? q.amount : null,
      serviceRequestId: q.serviceRequestId || null });
  }
  for (const d of hired.docs) {
    const q = d.data();
    items.push({ ...blank, id: `hire_${d.id}`, kind: 'hire', at: millis(q.acceptedAt) || 0, actorId: q.customerId || '', actorName: '',
      otherId: q.tradieId || null, trades: q.trades || [], area: area(q),
      amount: typeof q.totalPrice === 'number' ? q.totalPrice : typeof q.amount === 'number' ? q.amount : null,
      serviceRequestId: q.serviceRequestId || null });
  }
  for (const d of unlocks.docs) {
    const q = d.data();
    items.push({ ...blank, id: `unlock_${d.id}`, kind: 'unlock', at: millis(q.unlockedAt) || 0, actorId: q.tradieId || '', actorName: '',
      otherId: q.customerId || null, trades: q.trades || [], area: area(q),
      amount: typeof q.unlockAmount === 'number' ? q.unlockAmount : null, serviceRequestId: q.serviceRequestId || null });
  }
  for (const d of payments.docs) {
    const t = d.data();
    items.push({ ...blank, id: `pay_${d.id}`, kind: 'payment', at: millis(t.createdAt) || 0, actorId: t.userId || '', actorName: '',
      amount: typeof t.amount === 'number' ? t.amount : null, subtype: t.type || null, serviceRequestId: t.serviceRequestId || null });
  }

  items.sort((a, b) => b.at - a.at);
  const page = items.slice(0, pageSize);
  const sourceFull = [posted, completed, quoted, hired, unlocks, payments].some((s) => s.size === pageSize);
  const hasMore = items.length > pageSize || sourceFull;

  const names = await userLookup(page.flatMap((i) => [i.actorId, i.otherId || '']));
  for (const i of page) {
    i.actorName = names.get(i.actorId)?.name || 'Unknown user';
    if (i.otherId) i.otherName = names.get(i.otherId)?.name || 'Unknown user';
  }

  return {
    items: page,
    nextBefore: hasMore && page.length > 0 ? page[page.length - 1].at : null,
  };
});
