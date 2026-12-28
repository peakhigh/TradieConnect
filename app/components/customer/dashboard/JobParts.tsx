import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { MessageCircle, FileText, Clock, CheckCircle2, Star, ChevronRight, Hammer, Plus } from 'lucide-react-native';
import { theme } from '../../../theme/theme';
import { toneColors, Tone } from '../../layout/tones';
import { Card, Grid, StatTile, Badge } from '../../layout';
import { SimpleButton as Button } from '../../UI/SimpleButton';
import { formatCurrency, formatTimeAgo } from '../../../utils/helpers';
import { AttentionItem, AttentionKind, JobView, JobStage, priceRange, STAGE_LABELS, STAGE_ORDER } from './jobModel';

export interface JobHandlers {
  onOpen: (job: JobView) => void;
  onCompare: (job: JobView) => void;
  onMessage: (job: JobView) => void;
  onComplete: (job: JobView) => void;
  onEdit: (job: JobView) => void;
  /** Jump to the 'Waiting for quotes' list (grouped stale line). */
  onShowWaiting: () => void;
}

const KIND: Record<AttentionKind, { icon: any; tone: Tone }> = {
  message: { icon: MessageCircle, tone: 'brand' },
  quotes: { icon: FileText, tone: 'accent' },
  stale: { icon: Clock, tone: 'warning' },
};

const ATTENTION_PREVIEW = 4;

/** "Needs you": one line per job that is waiting on the customer, with one button. */
export function AttentionList({ items, handlers }: { items: AttentionItem[]; handlers: JobHandlers }) {
  const [expanded, setExpanded] = useState(false);
  if (items.length === 0) {
    return (
      <View style={styles.caughtUp} testID="attention-empty">
        <CheckCircle2 size={18} color={theme.colors.success} />
        <Text style={styles.caughtUpText}>You're all caught up. Nothing needs you right now.</Text>
      </View>
    );
  }
  // Collapsed: the first few, but always keep the grouped "no quotes yet" line visible.
  const group = items.find((i) => i.groupCount);
  const shown = expanded
    ? items
    : group && items.indexOf(group) >= ATTENTION_PREVIEW
      ? [...items.slice(0, ATTENTION_PREVIEW - 1), group]
      : items.slice(0, ATTENTION_PREVIEW);
  const run = (item: AttentionItem) => {
    if (item.groupCount) handlers.onShowWaiting();
    else if (item.kind === 'message') handlers.onMessage(item.job);
    else if (item.kind === 'quotes') handlers.onCompare(item.job);
    else handlers.onEdit(item.job);
  };
  return (
    <Card padding={0} style={styles.attentionCard} testID="attention-list">
      <View style={styles.attentionHead}>
        <Text style={styles.attentionTitle}>Needs you</Text>
        <View style={styles.countPill}>
          <Text style={styles.countPillText}>{items.length}</Text>
        </View>
      </View>
      {shown.map((item, i) => {
        const { icon: Icon, tone } = KIND[item.kind];
        const c = toneColors[tone];
        return (
          <View key={item.key} style={[styles.attentionRow, i > 0 && styles.divider]}>
            <Pressable style={styles.attentionBody} onPress={() => (item.groupCount ? handlers.onShowWaiting() : handlers.onOpen(item.job))} accessibilityRole="button">
              <View style={[styles.iconBubble, { backgroundColor: c.bg }]}>
                <Icon size={16} color={c.fg} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.rowDetail} numberOfLines={1}>{item.detail}</Text>
              </View>
            </Pressable>
            <Button
              title={item.action}
              size="small"
              variant={item.kind === 'stale' ? 'outline' : 'primary'}
              onPress={() => run(item)}
              testID={item.groupCount ? 'btn-attention-stale-group' : `btn-attention-${item.kind}-${item.job.id}`}
            />
          </View>
        );
      })}
      {items.length > ATTENTION_PREVIEW ? (
        <Pressable style={[styles.moreRow, styles.divider]} onPress={() => setExpanded((v) => !v)} accessibilityRole="button">
          <Text style={styles.moreText}>{expanded ? 'Show less' : `Show all ${items.length}`}</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

/** One-line summary of where a job is at, per stage. */
export function stageDetail(job: JobView): string {
  switch (job.stage) {
    case 'quotes': {
      const n = job.openQuotes.length;
      const range = priceRange(job, formatCurrency);
      return `${n} quote${n === 1 ? '' : 's'}${range ? ` · ${range}` : ''}`;
    }
    case 'progress':
      return job.accepted
        ? `${job.accepted.tradieName} · ${formatCurrency(job.accepted.totalPrice)}`
        : 'Tradie hired';
    case 'waiting':
      return `Posted ${formatTimeAgo(job.createdAt)}${job.postcode ? ` · ${job.postcode}` : ''}${job.stale ? ' · no quotes yet' : ''}`;
    case 'done':
      return job.finalPrice != null ? formatCurrency(job.finalPrice) : 'Completed';
  }
}

function RowAction({ job, handlers }: { job: JobView; handlers: JobHandlers }) {
  const id = job.id;
  if (job.stage === 'quotes') return <Button title="Compare" size="small" onPress={() => handlers.onCompare(job)} testID={`btn-compare-${id}`} />;
  if (job.stage === 'progress') {
    return job.unread > 0 ? (
      <Button title="Reply" size="small" onPress={() => handlers.onMessage(job)} testID={`btn-reply-${id}`} />
    ) : (
      <Button title="Mark complete" size="small" variant="outline" onPress={() => handlers.onComplete(job)} testID={`btn-complete-${id}`} />
    );
  }
  if (job.stage === 'waiting' && job.stale) {
    return <Button title="Edit" size="small" variant="ghost" onPress={() => handlers.onEdit(job)} testID={`btn-edit-${id}`} />;
  }
  return null;
}

/** Compact row for the busy view: trade, where it's at, one button. */
export function JobRow({
  job, handlers, selected, first,
}: { job: JobView; handlers: JobHandlers; selected?: boolean; first?: boolean }) {
  return (
    <View style={[styles.jobRow, !first && styles.divider, selected && styles.jobRowSelected]} testID={`row-job-${job.id}`}>
      <Pressable
        style={({ hovered }: any) => [styles.jobBody, hovered && styles.hover]}
        onPress={() => handlers.onOpen(job)}
        accessibilityRole="button"
        accessibilityLabel={`${job.trade}, ${stageDetail(job)}`}
      >
        <View style={styles.flex}>
          <View style={styles.titleLine}>
            <Text style={styles.rowTitle} numberOfLines={1}>{job.trade}</Text>
            {job.unread > 0 ? (
              <View style={styles.unreadPill}>
                <MessageCircle size={11} color="#FFFFFF" />
                <Text style={styles.unreadText}>{job.unread}</Text>
              </View>
            ) : null}
          </View>
          {job.description ? <Text style={styles.rowDesc} numberOfLines={1}>{job.description}</Text> : null}
          <View style={styles.titleLine}>
            <Text style={[styles.rowDetail, job.stale && styles.staleText]} numberOfLines={1}>{stageDetail(job)}</Text>
            {job.stage === 'done' && job.rating != null ? (
              <View style={styles.ratingInline}>
                <Star size={12} color={theme.colors.accent} fill={theme.colors.accent} />
                <Text style={styles.rowDetail}>{job.rating}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
      <RowAction job={job} handlers={handlers} />
      {selected ? <ChevronRight size={16} color={theme.colors.primary} /> : null}
    </View>
  );
}

const STAGE_TILE: Record<JobStage, { icon: any; tone: Tone }> = {
  quotes: { icon: FileText, tone: 'accent' },
  progress: { icon: Hammer, tone: 'brand' },
  waiting: { icon: Clock, tone: 'neutral' },
  done: { icon: CheckCircle2, tone: 'success' },
};

/**
 * One tile per stage with its count. Tapping a tile shows that stage's jobs
 * below (keeps the old chip-stage-* test IDs).
 */
export function StageTiles({
  counts, current, onPick, doneLabel,
}: { counts: Record<JobStage, number>; current: JobStage; onPick: (s: JobStage) => void; doneLabel?: string }) {
  return (
    <Grid columns={{ phone: 2, desktop: 4 }} gap={12} style={styles.tiles}>
      {STAGE_ORDER.map((stage) => {
        const on = stage === current;
        return (
          <View key={stage} style={[styles.tileWrap, on && styles.tileWrapOn]} accessibilityState={{ selected: on }}>
            <StatTile
              label={STAGE_LABELS[stage]}
              value={stage === 'done' && doneLabel ? doneLabel : counts[stage]}
              icon={STAGE_TILE[stage].icon}
              tone={STAGE_TILE[stage].tone}
              onPress={() => onPick(stage)}
              testID={`chip-stage-${stage}`}
            />
          </View>
        );
      })}
    </Grid>
  );
}

/** Dashed "add" tile that ends a grid of job cards. */
export function NewJobTile({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ hovered }: any) => [styles.newTile, hovered && styles.newTileHover]}
      accessibilityRole="button"
      testID="btn-new-job-tile"
    >
      <View style={styles.newTileIcon}>
        <Plus size={22} color={theme.colors.primary} />
      </View>
      <Text style={styles.newTileTitle}>Post another job</Text>
      <Text style={styles.newTileText}>Free to post. Local tradies send quotes.</Text>
    </Pressable>
  );
}

const STEPS = ['Posted', 'Quotes', 'Hired', 'Done'];
const STEP_INDEX: Record<JobStage, number> = { waiting: 0, quotes: 1, progress: 2, done: 3 };

/** Posted → Quotes → Hired → Done. */
export function StageProgress({ stage }: { stage: JobStage }) {
  const current = STEP_INDEX[stage];
  return (
    <View style={styles.steps} accessibilityLabel={`Stage: ${STEPS[current]}`}>
      {STEPS.map((label, i) => {
        const reached = i <= current;
        return (
          <React.Fragment key={label}>
            {i > 0 ? <View style={[styles.stepLine, reached && styles.stepLineOn]} /> : null}
            <View style={styles.step}>
              <View style={[styles.stepDot, reached && styles.stepDotOn, i === current && styles.stepDotCurrent]} />
              <Text style={[styles.stepLabel, i === current && styles.stepLabelCurrent]}>{label}</Text>
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}

const QUOTE_PREVIEW = 3;

/** Roomy card for customers with only a few jobs: progress, quotes inline, next step. */
export function JobCard({ job, handlers }: { job: JobView; handlers: JobHandlers }) {
  const needsYou = job.unread > 0 || job.stage === 'quotes' || job.stale;
  return (
    <Card style={styles.jobCard} testID={`card-job-${job.id}`}>
      <View style={styles.cardHead}>
        <View style={styles.flex}>
          {needsYou ? <Badge label="Needs you" tone="accent" dot /> : <Badge label={STAGE_LABELS[job.stage]} tone="neutral" />}
        </View>
        <Pressable onPress={() => handlers.onOpen(job)} hitSlop={8} accessibilityRole="link" style={styles.viewLinkRow}>
          <Text style={styles.viewLink}>View job</Text>
          <ChevronRight size={15} color={theme.colors.primary} />
        </Pressable>
      </View>
      <Pressable onPress={() => handlers.onOpen(job)} accessibilityRole="link">
        <Text style={styles.cardTitle} numberOfLines={1}>{job.trade}</Text>
        <Text style={styles.rowDetail}>
          Posted {formatTimeAgo(job.createdAt)}{job.postcode ? ` · ${job.postcode}` : ''}
        </Text>
      </Pressable>
      {job.description ? <Text style={styles.cardDesc} numberOfLines={2}>{job.description}</Text> : null}

      <StageProgress stage={job.stage} />

      {job.stage === 'waiting' ? (
        <Text style={[styles.note, job.stale && styles.staleText]}>
          {job.stale
            ? `No quotes after ${job.ageDays} days. Adding photos or more detail usually helps.`
            : `Tradies${job.postcode ? ` near ${job.postcode}` : ''} can see your job. We'll notify you when quotes arrive.`}
        </Text>
      ) : null}

      {job.stage === 'quotes' ? (
        <View style={styles.quoteList}>
          {job.openQuotes.slice(0, QUOTE_PREVIEW).map((q, i) => (
            <View key={q.id} style={[styles.quoteRow, i > 0 && styles.divider]}>
              <View style={styles.flex}>
                <Text style={styles.quoteName} numberOfLines={1}>{q.tradieName}</Text>
                <Text style={styles.rowDetail} numberOfLines={1}>
                  {q.tradieRating > 0 ? `★ ${q.tradieRating.toFixed(1)} · ` : ''}
                  {q.timelineDays > 0 ? `${q.timelineDays} day${q.timelineDays > 1 ? 's' : ''}` : 'Timeline not given'}
                </Text>
              </View>
              <Text style={styles.quotePrice}>{formatCurrency(q.totalPrice)}</Text>
            </View>
          ))}
          {job.openQuotes.length > QUOTE_PREVIEW ? (
            <Text style={styles.moreQuotes}>+{job.openQuotes.length - QUOTE_PREVIEW} more</Text>
          ) : null}
        </View>
      ) : null}

      {job.stage === 'progress' && job.accepted ? (
        <View style={styles.hiredRow}>
          <View style={styles.flex}>
            <Text style={styles.rowDetail}>Hired</Text>
            <Text style={styles.quoteName}>{job.accepted.tradieName}</Text>
          </View>
          <Text style={styles.quotePrice}>{formatCurrency(job.accepted.totalPrice)}</Text>
        </View>
      ) : null}

      <View style={styles.spacer} />
      <View style={styles.cardActions}>
        {job.stage === 'quotes' ? (
          <Button title="Compare & hire" onPress={() => handlers.onCompare(job)} size="small" testID={`btn-compare-${job.id}`} />
        ) : null}
        {job.stage === 'progress' ? (
          <Button
            title="Mark complete"
            onPress={() => handlers.onComplete(job)}
            size="small"
            variant={job.unread > 0 ? 'outline' : 'primary'}
            testID={`btn-complete-${job.id}`}
          />
        ) : null}
        {job.unread > 0 || job.stage === 'progress' ? (
          <Button
            title={job.unread > 0 ? `Reply (${job.unread})` : 'Message'}
            onPress={() => handlers.onMessage(job)}
            size="small"
            variant={job.unread > 0 && job.stage !== 'quotes' ? 'primary' : 'outline'}
            testID={`btn-message-${job.id}`}
          />
        ) : null}
        {job.stage === 'waiting' ? (
          <Button title="Edit job" onPress={() => handlers.onEdit(job)} size="small" variant="outline" testID={`btn-edit-${job.id}`} />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  divider: { borderTopWidth: 1, borderTopColor: theme.colors.border.light },
  hover: { opacity: 0.85 },

  caughtUp: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 14,
    borderRadius: 12, backgroundColor: toneColors.success.bg, marginBottom: 20,
  },
  caughtUpText: { flex: 1, fontSize: theme.fontSize.sm, fontWeight: '600', color: theme.colors.success },

  attentionCard: { marginBottom: 20, overflow: 'hidden' },
  attentionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  attentionTitle: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.text.primary },
  countPill: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 7, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center' },
  countPillText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  attentionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  attentionBody: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBubble: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  moreRow: { paddingVertical: 12, alignItems: 'center' },
  moreText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.primary },

  rowTitle: { flexShrink: 1, fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text.primary },
  rowDesc: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, marginTop: 2 },
  rowDetail: { flexShrink: 1, fontSize: theme.fontSize.sm, color: theme.colors.text.tertiary, marginTop: 2 },
  staleText: { color: toneColors.warning.fg },

  jobRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: theme.colors.surface },
  jobRowSelected: { backgroundColor: toneColors.brand.bg },
  jobBody: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  unreadPill: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, height: 18, borderRadius: 9, backgroundColor: theme.colors.primary },
  unreadText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  ratingInline: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },

  steps: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 16, marginBottom: 4 },
  step: { alignItems: 'center', width: 52 },
  stepDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: theme.colors.border.medium, backgroundColor: theme.colors.surface },
  stepDotOn: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primary },
  stepDotCurrent: { width: 14, height: 14, borderRadius: 7, borderColor: theme.colors.accent, backgroundColor: theme.colors.accent },
  stepLine: { flex: 1, height: 2, marginTop: 6, marginHorizontal: -18, backgroundColor: theme.colors.border.light },
  stepLineOn: { backgroundColor: theme.colors.primary },
  stepLabel: { fontSize: 11, color: theme.colors.text.tertiary, marginTop: 6 },
  stepLabelCurrent: { fontWeight: '800', color: theme.colors.text.primary },

  jobCard: { height: '100%', borderRadius: 18 },
  spacer: { flexGrow: 1 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  cardTitle: { fontSize: 20, fontWeight: '800', color: theme.colors.text.primary, letterSpacing: -0.3 },
  viewLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewLink: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.primary },
  cardDesc: { fontSize: theme.fontSize.sm, lineHeight: 20, color: theme.colors.text.secondary, marginTop: 8 },
  note: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, marginTop: 12, lineHeight: 20 },
  quoteList: { marginTop: 12, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.border.light, overflow: 'hidden' },
  quoteRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  quoteName: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.text.primary },
  quotePrice: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.text.primary },
  moreQuotes: { fontSize: theme.fontSize.xs, color: theme.colors.text.tertiary, paddingHorizontal: 12, paddingBottom: 10 },
  hiredRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: theme.colors.surfaceSecondary },
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },

  tiles: { marginBottom: 20 },
  tileWrap: { flex: 1, borderRadius: 18, borderWidth: 2, borderColor: 'transparent' },
  tileWrapOn: { borderColor: theme.colors.primary },

  newTile: {
    height: '100%', minHeight: 180, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed',
    borderColor: theme.colors.border.medium, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 6,
  },
  newTileHover: { borderColor: theme.colors.primary, backgroundColor: theme.colors.surface },
  newTileIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primaryLight, marginBottom: 6 },
  newTileTitle: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.text.primary },
  newTileText: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, textAlign: 'center' },
});
