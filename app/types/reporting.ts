export type CompetitionLevel = 'low' | 'medium' | 'high';
export type DemandLevel = 'low' | 'medium' | 'high';

export interface SuburbTradeStat {
  id: string;
  suburbKey: string;
  suburb: string;
  postcode: string;
  state?: string;
  tradeKey: string;
  trade: string;
  period: string;
  requestCount: number;
  activeRequestCount: number;
  completedCount: number;
  quoteCount: number;
  unlockCount: number;
  totalQuotedValue: number;
  acceptedValue: number;
  avgQuoteValue: number;
  avgAcceptedValue: number;
  avgQuotesPerRequest: number;
  competitionLevel: CompetitionLevel;
  demandLevel: DemandLevel;
}

export interface SuburbStat extends Omit<SuburbTradeStat, 'tradeKey' | 'trade'> {}

export interface TradeStat {
  id: string;
  tradeKey: string;
  trade: string;
  period: string;
  requestCount: number;
  activeRequestCount: number;
  completedCount: number;
  quoteCount: number;
  unlockCount: number;
  totalQuotedValue: number;
  acceptedValue: number;
  avgQuoteValue: number;
  avgAcceptedValue: number;
  avgQuotesPerRequest: number;
  competitionLevel: CompetitionLevel;
  demandLevel: DemandLevel;
}

export interface NearbySuburbRow {
  suburbKey: string;
  suburb: string;
  postcode: string;
  distanceKm: number;
  stats: SuburbTradeStat | null;
}

export type RankSortBy = 'acceptedValue' | 'requestCount' | 'quoteCount' | 'avgQuoteValue';

// ---- Reporting v2 (docs/tradie-reporting-v2.md) ----

export type ReportWindow = 'month' | '90d' | 'all';
export type ReportLevel = 'pc' | 'state' | 'au';
/** A figure held back because there isn't enough data yet. */
export interface Locked { need: number; have: number }

export interface AreaSummary {
  jobs: number | null;
  completed: number | null;
  money: number | null;
  avgJobValue: number | null;
  quotesPerJob: number | null;
  unanswered: number | null;
  locked: Locked | null;
  avgQuote?: number | null;
  avgQuoteLocked?: Locked | null;
}

export interface TradieReportV2 {
  enabled: boolean;
  level?: ReportLevel;
  postcode?: string;
  state?: string | null;
  key?: string;
  trade?: string;
  window?: ReportWindow;
  area?: AreaSummary;
  me?: {
    unlocks: number; quotes: number; wins: number; winRate: number | null;
    wonValue: number; earned: number; refunds: number; shareOfJobs: number | null;
  };
  rank?: { by: 'money' | 'jobs'; position: number | null; of: number | null; median: number | null; builtAt: string | null; locked: Locked | null };
  lose?: {
    losses: number;
    groups: { lt5: number; '5to10': number; '10to20': number; gt20: number; cheaperButLost: number } | null;
    avgGapPct: number | null;
    missedValue: number | null;
    advice: { pct: number; jobs: number; value: number }[] | null;
    locked: Locked | null;
  };
  learn?: {
    tradeKey: string; trade: string; mine: boolean; jobs: number | null; avgJobValue: number | null;
    unanswered: number | null; jobsPerTradie: number | null; locked: Locked | null;
  }[];
  trend?: { month: string; areaMoney: number; areaJobs: number; myEarned?: number; myWins?: number }[];
}
