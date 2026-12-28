import { useEffect, useMemo, useRef, useState } from 'react';
import {
  db,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  getDoc,
  getDocs,
  doc,
} from '../../services/firebase';

/** A tradie's row in `quotes` (one per unlocked job). */
export interface TradieQuote {
  id: string;
  serviceRequestId: string;
  tradieId: string;
  status: 'unlocked' | 'pending' | 'quoted' | 'accepted' | 'rejected' | 'withdrawn';
  amount?: number;
  totalPrice?: number;
  materialsCost?: number;
  laborCost?: number;
  timelineDays?: number;
  estimatedStartDate?: any;
  notes?: string;
  trades?: string[];
  tradeType?: string;
  postcode?: string;
  suburb?: string;
  createdAt?: any;
  quotedAt?: any;
  acceptedAt?: any;
}

/** The fields of a won job's request that the tradie screens show. */
export interface WonJobRequest {
  id: string;
  status: string;
  description?: string;
  trades?: string[];
  postcode?: string;
  suburb?: string;
  urgency?: string;
  photos?: string[];
  finalPrice?: number;
  rating?: number;
  review?: string;
  completedAt?: any;
}

export type JobStage = 'quotes' | 'won' | 'completed';

export const toMillis = (ts: any): number => {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  if (ts.seconds || ts._seconds) return (ts.seconds || ts._seconds) * 1000;
  const d = new Date(ts);
  return isNaN(d.getTime()) ? 0 : d.getTime();
};

/**
 * Where a quote belongs in "My jobs": open quotes, won jobs still to do, or
 * finished jobs (completed, or cancelled after the tradie was hired).
 */
export function stageOf(q: TradieQuote, req?: WonJobRequest): JobStage {
  if (q.status !== 'accepted') return 'quotes';
  if (req && (req.status === 'completed' || req.status === 'cancelled')) return 'completed';
  return 'won';
}

/**
 * Live list of the tradie's quotes plus the request of every won job (to tell
 * "won, still to do" from "completed" and to show the final price/review).
 */
export function useTradieJobs(tradieId: string | undefined, max = 50) {
  const [quotes, setQuotes] = useState<TradieQuote[]>([]);
  const [requests, setRequests] = useState<Record<string, WonJobRequest>>({});
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const fetched = useRef<Record<string, string>>({});

  useEffect(() => {
    if (!tradieId) return;
    const q = query(
      collection(db, 'quotes'),
      where('tradieId', '==', tradieId),
      orderBy('createdAt', 'desc'),
      limit(max)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setQuotes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        setLoading(false);
      },
      (err) => {
        console.error('Error loading quotes:', err);
        setLoading(false);
      }
    );
    return unsub;
  }, [tradieId, max, version]);

  // Load the request behind each accepted quote (once per quote status change).
  const acceptedKey = useMemo(
    () => quotes.filter((q) => q.status === 'accepted').map((q) => q.serviceRequestId).join(','),
    [quotes]
  );
  useEffect(() => {
    const ids = acceptedKey ? acceptedKey.split(',') : [];
    const todo = ids.filter((id) => fetched.current[id] !== String(version));
    if (!todo.length) return;
    let active = true;
    Promise.all(
      todo.map(async (id) => {
        try {
          const snap = await getDoc(doc(db, 'serviceRequests', id));
          return snap.exists() ? ({ id, ...(snap.data() as any) } as WonJobRequest) : null;
        } catch (e) {
          console.error('Error loading job', id, e);
          return null;
        }
      })
    ).then((rows) => {
      if (!active) return;
      todo.forEach((id) => (fetched.current[id] = String(version)));
      setRequests((prev) => {
        const next = { ...prev };
        rows.forEach((r) => r && (next[r.id] = r));
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, [acceptedKey, version]);

  // Still loading while any won job's request hasn't been fetched yet, so a
  // finished job never shows up as "won" for a moment.
  const pending = acceptedKey ? acceptedKey.split(',').some((id) => fetched.current[id] !== String(version)) : false;

  return {
    quotes,
    requests,
    loading: loading || (pending && !Object.keys(requests).length),
    refresh: () => setVersion((v) => v + 1),
  };
}

/** Contact details for a won job (address + phone), from private/contact. */
export interface JobContact {
  address: string;
  phone: string;
}

export async function fetchJobContact(serviceRequestId: string): Promise<JobContact | null> {
  const snap = await getDoc(doc(db, 'serviceRequests', serviceRequestId, 'private', 'contact'));
  if (!snap.exists()) return null;
  const data = snap.data() as any;
  return { address: data.customerAddress || 'Not provided', phone: data.customerPhone || 'Not provided' };
}

/** The tradie's chat room for a job, if one exists. */
export async function findJobChatRoom(serviceRequestId: string, tradieId: string): Promise<string | null> {
  const snap = await getDocs(
    query(
      collection(db, 'chatRooms'),
      where('serviceRequestId', '==', serviceRequestId),
      where('tradieId', '==', tradieId),
      limit(1)
    )
  );
  return snap.empty ? null : snap.docs[0].id;
}
