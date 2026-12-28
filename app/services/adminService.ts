import { runCloudFunction } from './cloudFunctions';
import type {
  AdminUserRow,
  AdminUserType,
  AdminUserStatus,
  AdminTransactionRow,
  AdminTransactionType,
  AdminActivityItem,
} from '../types';

/**
 * Admin data access. Every read goes through an admin-checked callable
 * (functions/src/modules/admin/adminLists.ts), paged server-side.
 */

export interface UserListParams {
  search?: string;
  userType?: AdminUserType | null;
  status?: AdminUserStatus | null;
  cursor?: string | null;
  limit?: number;
}

export interface UserListPage {
  users: AdminUserRow[];
  nextCursor: string | null;
  /** How many user docs the server read (name searches scan). */
  scanned: number;
}

export function listUsers(params: UserListParams): Promise<UserListPage> {
  return runCloudFunction<UserListPage>('adminListUsers', params);
}

export interface TransactionListParams {
  type?: AdminTransactionType | null;
  userId?: string | null;
  cursor?: string | null;
  limit?: number;
}

export interface TransactionListPage {
  transactions: AdminTransactionRow[];
  nextCursor: string | null;
}

export function listTransactions(params: TransactionListParams): Promise<TransactionListPage> {
  return runCloudFunction<TransactionListPage>('adminListTransactions', params);
}

export interface ActivityPage {
  items: AdminActivityItem[];
  /** Pass back as `before` for the next (older) page; null at the end. */
  nextBefore: number | null;
}

export function listActivity(params: { before?: number | null; limit?: number }): Promise<ActivityPage> {
  return runCloudFunction<ActivityPage>('adminListActivity', params);
}

export function setUserStatus(userId: string, status: AdminUserStatus) {
  return runCloudFunction<{ success: boolean; message: string }>('adminSetUserStatus', { userId, status });
}
