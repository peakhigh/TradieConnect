import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  db,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  doc,
  updateDoc,
  writeBatch,
} from '../services/firebase';
import { useAuth } from './AuthContext';
import { secureError } from '../utils/logger';

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  itemId?: string;
  goto?: string;
  read: boolean;
  createdAt: Date;
}

interface NotificationsContextType {
  notifications: AppNotification[];
  unreadCount: number;
  unreadMessageCount: number;
  loading: boolean;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

const NotificationsContext = createContext<NotificationsContextType | undefined>(undefined);

export const useNotifications = () => {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used within a NotificationsProvider');
  return ctx;
};

/** The bell shows the latest 50; older ones aren't worth a live read. */
const NOTIFICATIONS_LIMIT = 50;

const toDate = (value: any): Date => {
  if (!value) return new Date();
  if (value?.toDate) return value.toDate();
  return new Date(value);
};

export const NotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  // Optimistic local read overrides so the badge clears instantly.
  const [localReadIds, setLocalReadIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user?.id) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.id),
      orderBy('createdAt', 'desc'),
      limit(NOTIFICATIONS_LIMIT)
    );

    const handle = (snapshot: any) => {
      const list: AppNotification[] = snapshot.docs.map((d: any) => {
        const data = d.data();
        return {
          id: d.id,
          userId: data.userId,
          title: data.title || '',
          message: data.message || data.body || '',
          type: data.type || 'general',
          itemId: data.itemId || data.referenceId || '',
          goto: data.goto || '',
          read: data.read ?? false,
          createdAt: toDate(data.createdAt),
        };
      });
      setNotifications(list);
      setLocalReadIds(new Set());
      setLoading(false);
    };

    // Live on every platform: a one-shot read on native left the bell badge
    // stale until the next sign-in. The listener only re-sends changed docs.
    return onSnapshot(q, handle, (e) => {
      secureError('Notifications subscription error:', e);
      setLoading(false);
    });
  }, [user?.id]);

  const merged = useMemo(() => {
    if (localReadIds.size === 0) return notifications;
    return notifications.map((n) => (localReadIds.has(n.id) ? { ...n, read: true } : n));
  }, [notifications, localReadIds]);

  const unreadCount = useMemo(() => merged.filter((n) => !n.read).length, [merged]);
  const unreadMessageCount = useMemo(
    () => merged.filter((n) => !n.read && n.type === 'chat_message').length,
    [merged]
  );

  const markAsRead = useCallback(async (id: string) => {
    setLocalReadIds((prev) => new Set(prev).add(id));
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (e) {
      secureError('markAsRead error:', e);
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    const unread = merged.filter((n) => !n.read);
    setLocalReadIds((prev) => {
      const next = new Set(prev);
      unread.forEach((n) => next.add(n.id));
      return next;
    });
    // One batched write (max 500 ops) instead of a request per notification.
    try {
      for (let i = 0; i < unread.length; i += 500) {
        const batch = writeBatch(db);
        unread.slice(i, i + 500).forEach((n) => batch.update(doc(db, 'notifications', n.id), { read: true }));
        await batch.commit();
      }
    } catch (e) {
      secureError('markAllAsRead error:', e);
    }
  }, [merged]);

  const value = useMemo<NotificationsContextType>(() => ({
    notifications: merged,
    unreadCount,
    unreadMessageCount,
    loading,
    markAsRead,
    markAllAsRead,
  }), [merged, unreadCount, unreadMessageCount, loading, markAsRead, markAllAsRead]);

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
};
