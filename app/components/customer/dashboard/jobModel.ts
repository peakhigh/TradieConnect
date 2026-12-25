/**
 * Turns the customer's raw data (requests, quotes, chat rooms) into one view
 * per job: which stage it is in, what the customer should do next, and the
 * "Needs you" list. Pure functions, no Firestore reads: the dashboard reuses
 * the listeners UserContext already has open.
 */
import type { ServiceRequest } from '../../../types';
import type { CustomerQuote } from '../../../context/UserContext';
import type { ChatRoom } from '../../../services/chatService';

export type JobStage = 'quotes' | 'progress' | 'waiting' | 'done';

export const STAGE_LABELS: Record<JobStage, string> = {
  quotes: 'Quotes to choose',
  progress: 'In progress',
  waiting: 'Waiting for quotes',
  done: 'Done',
};

/** Order the stage tabs appear in (most decisions first). */
export const STAGE_ORDER: JobStage[] = ['quotes', 'progress', 'waiting', 'done'];

/** A job with no quotes after this many days gets an "Edit job" nudge. */
export const STALE_DAYS = 3;

/** At or below this many active jobs the dashboard uses roomy cards instead of tabs. */
export const LIGHT_MODE_MAX_JOBS = 3;

export interface JobView {
  id: string;
  trade: string;
  description: string;
  postcode: string;
  createdAt: Date;
  stage: JobStage;
  /** Quotes still waiting for the customer's decision, cheapest first. */
  openQuotes: CustomerQuote[];
  accepted?: CustomerQuote;
  unread: number;
  /** Tradie who sent the newest unread message. */
  unreadFrom?: string;
  ageDays: number;
  stale: boolean;
  priceMin?: number;
  priceMax?: number;
  finalPrice?: number;
  rating?: number;
  /** Most recent activity, used to sort within a stage. */
  activityAt: number;
}

const DAY = 86400000;

const toDate = (v: any): Date => {
  if (!v) return new Date(0);
  if (v instanceof Date) return v;
  if (typeof v.toDate === 'function') return v.toDate();
  return new Date(v);
};

const tradeOf = (r: any): string =>
  (Array.isArray(r.trades) && r.trades.length ? r.trades.join(', ') : r.tradeType) || 'Service';

export function buildJobs(
  requests: ServiceRequest[],
  quotes: CustomerQuote[],
  rooms: ChatRoom[],
  completed: any[] = [],
  now = Date.now()
): JobView[] {
  const quotesByJob = new Map<string, CustomerQuote[]>();
  for (const q of quotes) {
    const list = quotesByJob.get(q.serviceRequestId) || [];
    list.push(q);
    quotesByJob.set(q.serviceRequestId, list);
  }
  const unreadByJob = new Map<string, { count: number; from?: string; at: number }>();
  for (const room of rooms) {
    if (!room.serviceRequestId) continue;
    const prev = unreadByJob.get(room.serviceRequestId) || { count: 0, at: 0 };
    const n = room.unreadByCustomer || 0;
    const at = toDate(room.lastMessageAt).getTime();
    unreadByJob.set(room.serviceRequestId, {
      count: prev.count + n,
      from: n > 0 && at >= prev.at ? room.tradieName : prev.from,
      at: Math.max(prev.at, at),
    });
  }

  const jobs: JobView[] = requests.map((req: any) => {
    const jobQuotes = quotesByJob.get(req.id) || [];
    const openQuotes = jobQuotes.filter((q) => q.status === 'quoted').sort((a, b) => a.totalPrice - b.totalPrice);
    const accepted = jobQuotes.find((q) => q.status === 'accepted');
    const unread = unreadByJob.get(req.id);
    const createdAt = toDate(req.createdAt);
    const ageDays = Math.max(0, Math.floor((now - createdAt.getTime()) / DAY));
    const stage: JobStage =
      req.status === 'assigned' || req.status === 'in-progress' ? 'progress' : openQuotes.length > 0 ? 'quotes' : 'waiting';
    const prices = openQuotes.map((q) => q.totalPrice).filter((p) => p > 0);
    return {
      id: req.id,
      trade: tradeOf(req),
      description: req.description || '',
      postcode: req.postcode || '',
      createdAt,
      stage,
      openQuotes,
      accepted,
      unread: unread?.count || 0,
      unreadFrom: unread?.from,
      ageDays,
      stale: stage === 'waiting' && ageDays >= STALE_DAYS,
      priceMin: prices.length ? Math.min(...prices) : undefined,
      priceMax: prices.length ? Math.max(...prices) : undefined,
      activityAt: Math.max(
        createdAt.getTime(),
        unread?.at || 0,
        ...openQuotes.map((q) => toDate(q.createdAt).getTime())
      ),
    };
  });

  for (const req of completed) {
    const createdAt = toDate(req.createdAt);
    jobs.push({
      id: req.id,
      trade: tradeOf(req),
      description: req.description || '',
      postcode: req.postcode || '',
      createdAt,
      stage: 'done',
      openQuotes: [],
      unread: 0,
      ageDays: Math.max(0, Math.floor((now - createdAt.getTime()) / DAY)),
      stale: false,
      finalPrice: typeof req.finalPrice === 'number' ? req.finalPrice : undefined,
      rating: typeof req.rating === 'number' ? req.rating : undefined,
      activityAt: toDate(req.completedAt || req.updatedAt || req.createdAt).getTime(),
    });
  }
  return jobs;
}

export type AttentionKind = 'message' | 'quotes' | 'stale';

export interface AttentionItem {
  key: string;
  kind: AttentionKind;
  job: JobView;
  title: string;
  detail: string;
  action: string;
  /** Set when several stale jobs are rolled into one line. */
  groupCount?: number;
}

/** More stale jobs than this collapse into one "N jobs have no quotes yet" line. */
const STALE_GROUP_MIN = 3;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function priceRange(job: JobView, fmt: (n: number) => string): string {
  if (job.priceMin == null) return '';
  return job.priceMin === job.priceMax ? fmt(job.priceMin) : `${fmt(job.priceMin)}–${fmt(job.priceMax!)}`;
}

/**
 * One item per job that needs the customer, most pressing first:
 * unread messages, then quotes to choose from, then jobs with no quotes for a while.
 */
export function buildAttention(jobs: JobView[], fmt: (n: number) => string): AttentionItem[] {
  const items: AttentionItem[] = [];
  const stale: JobView[] = [];
  for (const job of jobs) {
    if (job.stage === 'done') continue;
    if (job.unread > 0) {
      items.push({
        key: `m-${job.id}`,
        kind: 'message',
        job,
        title: `${job.trade}: ${plural(job.unread, 'new message')}`,
        detail: job.unreadFrom ? `From ${job.unreadFrom}` : 'Open the conversation',
        action: 'Reply',
      });
    } else if (job.stage === 'quotes') {
      const range = priceRange(job, fmt);
      items.push({
        key: `q-${job.id}`,
        kind: 'quotes',
        job,
        title: `${plural(job.openQuotes.length, 'quote')} on ${job.trade}`,
        detail: range || 'Compare and pick a tradie',
        action: 'Compare',
      });
    } else if (job.stale) {
      stale.push(job);
    }
  }
  if (stale.length >= STALE_GROUP_MIN) {
    const oldest = stale.reduce((a, b) => (b.ageDays > a.ageDays ? b : a));
    items.push({
      key: 'stale-group',
      kind: 'stale',
      job: oldest,
      title: `${stale.length} jobs have no quotes yet`,
      detail: `Oldest posted ${plural(oldest.ageDays, 'day')} ago · photos or more detail can help`,
      action: 'Review',
      groupCount: stale.length,
    });
  } else {
    for (const job of stale) {
      items.push({
        key: `s-${job.id}`,
        kind: 'stale',
        job,
        title: `No quotes yet on ${job.trade}`,
        detail: `Posted ${plural(job.ageDays, 'day')} ago · photos or more detail can help`,
        action: 'Edit job',
      });
    }
  }
  const rank: Record<AttentionKind, number> = { message: 0, quotes: 1, stale: 2 };
  return items.sort((a, b) => rank[a.kind] - rank[b.kind] || b.job.activityAt - a.job.activityAt);
}

/** Within a stage: jobs with unread messages first, then most recent activity. */
export function sortJobs(jobs: JobView[]): JobView[] {
  return [...jobs].sort((a, b) => (b.unread > 0 ? 1 : 0) - (a.unread > 0 ? 1 : 0) || b.activityAt - a.activityAt);
}

export function matchesSearch(job: JobView, term: string): boolean {
  const t = term.trim().toLowerCase();
  if (!t) return true;
  return (
    job.trade.toLowerCase().includes(t) ||
    job.description.toLowerCase().includes(t) ||
    job.postcode.includes(t)
  );
}
