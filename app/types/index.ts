import { ServiceRequestStatus } from './serviceRequestStatus';

export type { ServiceRequestStatus };

export interface User {
  id: string;
  phoneNumber?: string;
  userType: 'customer' | 'tradie' | 'admin';
  // Common profile fields (present on customer & tradie user docs)
  firstName?: string;
  lastName?: string;
  displayName?: string;
  email?: string;
  address?: string;
  postcode?: string;
  fcmToken?: string | null;
  webPushToken?: string | null;
  // Tradie-only fields (optional on the base type for convenience)
  businessName?: string;
  licenseNumber?: string;
  walletBalance?: number;
  rating?: number;
  totalJobs?: number;
  onboardingCompleted?: boolean;
  interestedTrades?: string[];
  interestedSuburbs?: string[];
  isApproved?: boolean;
  /** Tradie: earnings from completed jobs (server-written). */
  totalEarnings?: number;
  /** Tradie: Australian Business Number, 11 digits. */
  abn?: string;
  createdAt?: Date | any;
  updatedAt?: Date | any;
}

/**
 * A customer's saved address (users/{uid}.savedAddresses). The users doc is
 * readable only by its owner and admins, so these stay private until the
 * customer shares one by accepting a quote.
 */
export interface SavedAddress {
  id: string;
  /** Short name, e.g. "Home", "Work", "Mum's place". */
  label: string;
  /** Full street address as the tradie should see it. */
  address: string;
  /** 4-digit postcode, used to pre-fill job posts. */
  postcode?: string;
}

/** Customer-only fields on the users doc. */
export interface CustomerProfileFields {
  savedAddresses?: SavedAddress[];
}

export interface Customer extends User {
  userType: 'customer';
  firstName: string;
  lastName: string;
  email?: string;
  address?: string;
}

export interface Tradie extends User {
  userType: 'tradie';
  firstName: string;
  lastName: string;
  businessName?: string;
  licenseNumber: string;
  insuranceDetails: InsuranceDetails;
  interestedSuburbs: string[];
  interestedTrades: string[];
  rating: number;
  totalJobs: number;
  walletBalance: number;
  isApproved: boolean;
}

export interface InsuranceDetails {
  provider: string;
  policyNumber: string;
  expiryDate: Date;
  coverageAmount: number;
}

export interface ServiceRequest {
  id: string;
  customerId: string;
  customer?: Customer; // Not embedded on the Firestore doc; populated client-side when needed
  trades: string[];
  tradeType?: string; // Legacy field for backward compatibility
  description: string;
  voiceMessage?: string;
  photos: string[];
  documents?: string[];
  postcode?: string;
  suburb?: string;
  urgency: 'low' | 'medium' | 'high';
  status: ServiceRequestStatus;
  // Set once a quote is accepted
  acceptedQuoteId?: string;
  customerAddress?: string;
  customerPhone?: string;
  createdAt: Date;
  updatedAt: Date;
  budget?: {
    min: number;
    max: number;
  };
  budgetMin?: number;
  budgetMax?: number;
  preferredDates?: {
    earliest: Date;
    latest: Date;
  };
  // Computed search fields
  searchKeywords?: string[];
  tradesLower?: string[];
  searchText?: string;
  tradeTypeLower?: string;
  descriptionLower?: string;
}

export interface Quote {
  id: string;
  serviceRequestId: string;
  tradieId: string;
  tradieName?: string;
  tradieRating?: number;
  tradie?: Tradie; // Optional: populated client-side, not stored on the quote doc
  // Runtime price fields (as stored in Firestore)
  totalPrice?: number;
  materialsCost?: number;
  laborCost?: number;
  timelineDays?: number;
  // Legacy aggregate shape (kept for backward compatibility)
  amount?: number;
  breakdown?: {
    materials: number;
    labour: number;
  };
  estimatedStartDate?: Date | null;
  estimatedCompletionDate?: Date | null;
  notes?: string;
  status: 'unlocked' | 'quoted' | 'pending' | 'accepted' | 'rejected';
  quotedAt?: Date;
  acceptedAt?: Date | null;
  createdAt: Date;
}

/** @deprecated Chat uses ChatMessage in services/chatService.ts. Kept for legacy references. */
export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  serviceRequestId?: string;
  quoteId?: string;
  content: string;
  timestamp: Date;
  read: boolean;
}

export interface UnlockTransaction {
  id: string;
  tradieId: string;
  serviceRequestId: string;
  amount: number;
  timestamp: Date;
  status: 'pending' | 'completed' | 'failed';
}

export interface WalletTransaction {
  id: string;
  userId: string;
  // recharge/bonus/refund/earning = credits; unlock/commission = debits.
  type: 'recharge' | 'unlock' | 'bonus' | 'refund' | 'earning' | 'commission';
  amount: number;
  description: string;
  timestamp: Date;
  status: 'pending' | 'completed' | 'failed';
}

// --- Admin lists (returned by the adminList* callables) ---

export type AdminUserType = 'customer' | 'tradie' | 'admin';
export type AdminUserStatus = 'active' | 'suspended';

/** One user in the admin users list. Phone is shown to admins; addresses never are. */
export interface AdminUserRow {
  id: string;
  name: string;
  businessName: string | null;
  userType: AdminUserType | string;
  status: AdminUserStatus;
  isApproved: boolean | null;
  onboardingCompleted: boolean | null;
  phoneNumber: string | null;
  walletBalance: number | null;
  /** Milliseconds since epoch. */
  createdAt: number | null;
}

export type AdminTransactionType = WalletTransaction['type'];

export interface AdminTransactionRow {
  id: string;
  type: AdminTransactionType | string;
  amount: number;
  description: string;
  status: string;
  userId: string;
  userName: string;
  userType: string;
  serviceRequestId: string | null;
  createdAt: number | null;
}

export type AdminActivityKind = 'job_posted' | 'unlock' | 'quote' | 'hire' | 'completion' | 'payment';

export interface AdminActivityItem {
  id: string;
  kind: AdminActivityKind;
  /** Milliseconds since epoch. */
  at: number;
  actorId: string;
  actorName: string;
  otherId: string | null;
  otherName: string | null;
  trades: string[];
  /** Suburb or postcode, never the street address. */
  area: string | null;
  amount: number | null;
  /** For payments: recharge, earning or refund. */
  subtype: string | null;
  serviceRequestId: string | null;
}
