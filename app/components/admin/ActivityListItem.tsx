import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { FilePlus2, Unlock, FileText, Handshake, CheckCircle2, Wallet } from 'lucide-react-native';
import { theme } from '../../theme/theme';
import { toneColors, Tone } from '../layout';
import { formatCurrency } from '../../utils/helpers';
import type { AdminActivityItem, AdminActivityKind } from '../../types';
import { whenLabel } from './format';

const KIND: Record<AdminActivityKind, { icon: LucideIcon; tone: Tone; label: string }> = {
  job_posted: { icon: FilePlus2, tone: 'info', label: 'Job posted' },
  unlock: { icon: Unlock, tone: 'accent', label: 'Unlock' },
  quote: { icon: FileText, tone: 'warning', label: 'Quote' },
  hire: { icon: Handshake, tone: 'brand', label: 'Hired' },
  completion: { icon: CheckCircle2, tone: 'success', label: 'Completed' },
  payment: { icon: Wallet, tone: 'success', label: 'Payment' },
};

const PAYMENT_VERB: Record<string, string> = {
  recharge: 'topped up their wallet',
  earning: 'was paid for a job',
  refund: 'got an unlock refund',
};

function sentence(i: AdminActivityItem): string {
  const job = i.trades.length ? i.trades.join(', ') : 'a job';
  // A bare postcode reads like a year ("in 2026"), so label it.
  const where = i.area ? (/^\d+$/.test(i.area) ? ` in postcode ${i.area}` : ` in ${i.area}`) : '';
  switch (i.kind) {
    case 'job_posted':
      return `${i.actorName} posted ${job}${where}`;
    case 'unlock':
      return `${i.actorName} unlocked ${job}${where}`;
    case 'quote':
      return `${i.actorName} quoted on ${job}${where}${i.otherName ? ` for ${i.otherName}` : ''}`;
    case 'hire':
      return `${i.actorName} hired ${i.otherName || 'a tradie'} for ${job}`;
    case 'completion':
      return `${i.actorName} marked ${job}${where} complete${i.otherName ? ` (${i.otherName})` : ''}`;
    case 'payment':
      return `${i.actorName} ${PAYMENT_VERB[i.subtype || ''] || 'made a payment'}`;
    default:
      return i.actorName;
  }
}

interface ActivityListItemProps {
  item: AdminActivityItem;
  /** Draw the line to the next item (off for the last one). */
  connector?: boolean;
}

/** One event in the admin activity feed: icon, sentence, time and amount. */
export function ActivityListItem({ item, connector = true }: ActivityListItemProps) {
  const k = KIND[item.kind];
  const c = toneColors[k.tone];
  const Icon = k.icon;
  return (
    <View style={styles.row} testID={`admin-activity-${item.id}`}>
      <View style={styles.rail}>
        <View style={[styles.icon, { backgroundColor: c.bg }]}>
          <Icon size={16} color={c.fg} />
        </View>
        {connector ? <View style={styles.line} /> : null}
      </View>
      <View style={styles.body}>
        <View style={styles.top}>
          <Text style={[styles.kind, { color: c.fg }]}>{k.label}</Text>
          <Text style={styles.when}>{whenLabel(item.at)}</Text>
        </View>
        <View style={styles.mainRow}>
          <Text style={styles.text}>{sentence(item)}</Text>
          {item.amount != null ? <Text style={styles.amount}>{formatCurrency(item.amount)}</Text> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  rail: {
    alignItems: 'center',
    width: 32,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: {
    flex: 1,
    width: 2,
    minHeight: 12,
    backgroundColor: theme.colors.border.light,
    marginVertical: 4,
  },
  body: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 16,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 1,
  },
  kind: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  when: {
    fontSize: 12,
    color: theme.colors.text.tertiary,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 2,
  },
  text: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    color: theme.colors.text.primary,
    lineHeight: 20,
  },
  amount: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.text.primary,
  },
});
