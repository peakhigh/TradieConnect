import { Platform } from 'react-native';

export function isWeb(): boolean {
  return Platform.OS === 'web';
}

export function isNotWeb(): boolean {
  return Platform.OS !== 'web';
}

export function isDev(): boolean {
  return process.env.NODE_ENV === 'development' || __DEV__;
}

export function formatNumber(num: number): string {
  if (num >= 1e9) return (num / 1e9).toFixed(1) + 'B';
  if (num >= 1e6) return (num / 1e6).toFixed(1) + 'M';
  if (num >= 1e3) return (num / 1e3).toFixed(1) + 'K';
  return num.toString();
}

/** "$1,234.50" (or "-$0.50"); tolerates undefined/NaN. */
export function formatCurrency(amount: number, currency = 'AUD', decimals = 2): string {
  const n = Number(amount) || 0;
  const [whole, frac] = Math.abs(n).toFixed(decimals).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${n < 0 ? '-' : ''}$${grouped}${frac ? `.${frac}` : ''}`;
}

/** Short money for tight spaces: "$950", "$7.2k", "$1.3m". */
export function formatCompactCurrency(amount: number): string {
  const n = Number(amount) || 0;
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return `${sign}$${Math.round(abs)}`;
}

export function formatMobileNumber(mobile: string): string {
  if (!mobile) return '';
  const digits = mobile.replace(/\D/g, '');
  // Australian mobile: 04XX XXX XXX
  if (digits.length === 10 && digits.startsWith('04')) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  // With +61
  if (digits.length === 11 && digits.startsWith('61')) {
    return `+61 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  return mobile;
}

export function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength) + '...';
}

/**
 * Convert any Firestore timestamp format to a readable date string.
 * Handles: Firestore Timestamp, serialized {seconds}, Date, string.
 */
export function timestampToReadable(timestamp: any, format?: string): string {
  if (!timestamp) return '';
  
  // Firestore Timestamp (has toDate method)
  if (timestamp?.toDate) {
    return formatDate(timestamp.toDate(), format);
  }
  
  // Serialized Firestore Timestamp {seconds} or {_seconds}
  if (timestamp?.seconds || timestamp?._seconds) {
    const secs = timestamp.seconds || timestamp._seconds;
    return formatDate(new Date(secs * 1000), format);
  }
  
  // String or Date
  const date = new Date(timestamp);
  if (!isNaN(date.getTime())) {
    return formatDate(date, format);
  }
  
  return '';
}

function formatDate(date: Date, format?: string): string {
  if (format === 'relative') return formatTimeAgo(date);
  // Default: "15 Mar 2025"
  return date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatChatTimestamp(dateInput: any): string {
  const date = dateInput?.toDate ? dateInput.toDate() : new Date(dateInput);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) + 
    ' ' + date.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit', hour12: true });
}
