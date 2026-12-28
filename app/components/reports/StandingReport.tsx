/**
 * Reporting v2 on the Insights screen (docs/tradie-reporting-v2.md §4):
 * pick a trade, an area and a time window, then see
 *   R1 My standing · R2 Why I lose · R3 Trades to learn · R5 Big picture · R6 Trend.
 * Figures the server holds back (not enough data yet) say what's still needed.
 * Renders nothing when reporting v2 is switched off (config/reporting).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Card, Grid, StatTile } from '../layout';
import { BarComparison } from './BarComparison';
import { theme } from '../../theme/theme';
import { formatCompactCurrency } from '../../utils/helpers';
import { stateOfPostcode } from '../../utils/geo';
import { getTradieReportV2 } from '../../services/reportingService';
import { Locked, ReportWindow, TradieReportV2 } from '../../types/reporting';

const money = formatCompactCurrency;
const pct = (r: number | null | undefined) => (r == null ? '—' : `${Math.round(r * 100)}%`);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;

const WINDOWS: { value: ReportWindow; label: string }[] = [
  { value: 'month', label: 'This month' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
];

interface Option { value: string; label: string }

function Pills({ options, value, onChange, idPrefix }: { options: Option[]; value: string; onChange: (v: string) => void; idPrefix: string }) {
  return (
    <View style={styles.pills} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <TouchableOpacity
            key={o.value}
            testID={`${idPrefix}-${slug(o.value)}`}
            accessibilityRole="radio"
            aria-checked={on}
            onPress={() => onChange(o.value)}
            style={[styles.pill, on && styles.pillOn]}
          >
            <Text style={[styles.pillText, on && styles.pillTextOn]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function NotEnough({ locked, what }: { locked: Locked; what: string }) {
  return (
    <Text style={styles.notEnough}>
      Not enough data yet: {locked.have} of {locked.need} {what} needed. This fills in by itself as jobs come in.
    </Text>
  );
}

function CardTitle({ children }: { children: string }) {
  return <Text style={styles.cardTitle}>{children}</Text>;
}

export function StandingReport({ trades, postcodes }: { trades: string[]; postcodes: string[] }) {
  const [trade, setTrade] = useState(trades[0] || '');
  const [area, setArea] = useState(postcodes[0] ? `pc:${postcodes[0]}` : 'au');
  const [window, setWindow] = useState<ReportWindow>('90d');
  const [rankBy, setRankBy] = useState<'money' | 'jobs'>('money');
  const [showTrend, setShowTrend] = useState(false);
  const [report, setReport] = useState<TradieReportV2 | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (!trades.includes(trade)) setTrade(trades[0] || ''); }, [trades, trade]);

  const areaOptions = useMemo<Option[]>(() => {
    const states = [...new Set(postcodes.map(stateOfPostcode).filter(Boolean) as string[])];
    return [
      ...postcodes.map((p) => ({ value: `pc:${p}`, label: p })),
      ...states.map((s) => ({ value: `state:${s}`, label: s })),
      { value: 'au', label: 'Australia' },
    ];
  }, [postcodes]);

  useEffect(() => {
    if (!trade) return;
    let cancelled = false;
    const [level, key] = area.split(':') as ['pc' | 'state' | 'au', string | undefined];
    setLoading(true);
    getTradieReportV2({
      trade, level, window, rankBy, trend: showTrend,
      ...(level === 'pc' ? { postcode: key } : level === 'state' ? { state: key } : {}),
    })
      .then((r) => { if (!cancelled) { setReport(r); setError(null); } })
      .catch((e) => { if (!cancelled) setError(e?.message || 'Could not load your report'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [trade, area, window, rankBy, showTrend]);

  if (!trade) return null;
  if (report && !report.enabled) return null;
  // Not available (e.g. the web app was deployed before the functions): stay
  // hidden like a switched-off feature rather than show an error box.
  if (error && !report) {
    if (__DEV__) console.warn('[StandingReport]', error);
    return null;
  }

  const r = report;
  const isPc = r?.level === 'pc';
  const where = isPc ? r?.postcode : r?.level === 'au' ? 'Australia' : r?.key;

  return (
    <View style={styles.wrap} testID="standing-report">
      <Text style={styles.heading}>Your standing</Text>
      <Pills idPrefix="report-trade" options={trades.map((t) => ({ value: t, label: t }))} value={trade} onChange={setTrade} />
      <Pills idPrefix="report-area" options={areaOptions} value={area} onChange={setArea} />
      <Pills idPrefix="report-window" options={WINDOWS} value={window} onChange={(v) => setWindow(v as ReportWindow)} />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {loading && !r ? <ActivityIndicator style={{ marginVertical: 24 }} color={theme.colors.primary} /> : null}

      {r?.area ? (
        <Card style={styles.card} testID="report-area">
          <CardTitle>{`${r.trade} in ${where}`}</CardTitle>
          {r.area.locked ? (
            <NotEnough locked={r.area.locked} what="jobs" />
          ) : (
            <Grid columns={{ phone: 2, tablet: 4, desktop: 4 }} gap={10}>
              <StatTile label="Jobs posted" value={r.area.jobs ?? '—'} tone="info" />
              <StatTile label="Money paid" value={money(r.area.money || 0)} tone="success" />
              <StatTile label="Average job" value={r.area.avgJobValue != null ? money(r.area.avgJobValue) : '—'} tone="neutral" />
              <StatTile label="Quotes per job" value={r.area.quotesPerJob ?? '—'} tone="neutral" />
            </Grid>
          )}
          {!isPc ? <Text style={styles.note}>Area totals only. Your own figures are per postcode.</Text> : null}
        </Card>
      ) : null}

      {isPc && r?.me ? (
        <Card style={styles.card} testID="report-me">
          <CardTitle>You</CardTitle>
          <Grid columns={{ phone: 2, tablet: 4, desktop: 4 }} gap={10}>
            <StatTile label="Quotes sent" value={r.me.quotes} tone="info" testID="report-me-quotes" />
            <StatTile label="Jobs won" value={r.me.wins} tone="success" testID="report-me-wins" />
            <StatTile label="Win rate" value={pct(r.me.winRate)} tone="neutral" />
            <StatTile label="Earned" value={money(r.me.earned)} hint="after the 5% fee" tone="success" testID="report-me-earned" />
          </Grid>
          {r.rank ? (
            <View style={styles.rankRow}>
              {r.rank.locked ? (
                <NotEnough locked={r.rank.locked} what="active tradies" />
              ) : r.rank.position ? (
                <Text style={styles.rankText} testID="report-rank">
                  You're #{r.rank.position} of {r.rank.of} {r.trade?.toLowerCase()} tradies here, by {r.rank.by === 'money' ? 'money won' : 'jobs won'}.
                </Text>
              ) : (
                <Text style={styles.rankText}>
                  {r.me.wins > 0 ? 'Not ranked yet: your rank appears after tonight’s update.' : 'Not ranked yet: win a job here to get on the board.'}
                </Text>
              )}
              <Pills
                idPrefix="report-rank-by"
                options={[{ value: 'money', label: 'By money' }, { value: 'jobs', label: 'By jobs' }]}
                value={rankBy}
                onChange={(v) => setRankBy(v as 'money' | 'jobs')}
              />
              <Text style={styles.note}>Ranks update overnight.</Text>
            </View>
          ) : null}
        </Card>
      ) : null}

      {isPc && r?.lose ? (
        <Card style={styles.card} testID="report-lose">
          <CardTitle>Why I lose</CardTitle>
          {r.lose.locked ? (
            <NotEnough locked={r.lose.locked} what="lost jobs" />
          ) : r.lose.groups ? (
            <>
              <BarComparison
                data={[
                  { label: 'Under 5% dearer', value: r.lose.groups.lt5 },
                  { label: '5–10% dearer', value: r.lose.groups['5to10'] },
                  { label: '10–20% dearer', value: r.lose.groups['10to20'] },
                  { label: 'Over 20% dearer', value: r.lose.groups.gt20 },
                  { label: 'Cheaper, still lost', value: r.lose.groups.cheaperButLost, highlight: true },
                ]}
              />
              {r.lose.advice?.filter((a) => a.jobs > 0).slice(0, 1).map((a) => (
                <Text key={a.pct} style={styles.advice} testID="report-advice">
                  Estimate: about {a.pct}% cheaper would have won ~{a.jobs} more {a.jobs === 1 ? 'job' : 'jobs'}, worth ~{money(a.value)}.
                </Text>
              ))}
              <Text style={styles.note}>
                {r.lose.avgGapPct != null ? `On average you were ${r.lose.avgGapPct}% dearer than the winner. ` : ''}
                Jobs you quoted on but lost were worth {money(r.lose.missedValue || 0)} at the winning prices.
              </Text>
            </>
          ) : null}
        </Card>
      ) : null}

      {isPc && r?.learn?.length ? (
        <Card style={styles.card} testID="report-learn">
          <CardTitle>{`Trades in ${r.postcode}`}</CardTitle>
          <Text style={styles.note}>Busiest per active tradie first: a good hint for a trade to add.</Text>
          {r.learn.map((t) => (
            <View key={t.tradeKey} style={styles.learnRow}>
              <Text style={[styles.learnTrade, t.mine && styles.mine]}>{t.trade}{t.mine ? ' (yours)' : ''}</Text>
              <Text style={styles.learnFigs}>
                {t.locked
                  ? `not enough data (${t.locked.have}/${t.locked.need} jobs)`
                  : `${t.jobs} jobs · ${t.jobsPerTradie} per tradie${t.avgJobValue != null ? ` · avg ${money(t.avgJobValue)}` : ''}${t.unanswered ? ` · ${t.unanswered} unanswered` : ''}`}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      <TouchableOpacity testID="btn-report-trend" accessibilityRole="button" onPress={() => setShowTrend((s) => !s)} style={styles.trendBtn}>
        <Text style={styles.trendBtnText}>{showTrend ? 'Hide' : 'Show'} month-by-month trend</Text>
      </TouchableOpacity>
      {showTrend && r?.trend ? (
        <Card style={styles.card} testID="report-trend">
          <CardTitle>{`Money paid for ${r.trade?.toLowerCase()} in ${where}, by month`}</CardTitle>
          <BarComparison
            maxBars={12}
            data={r.trend.map((t) => ({
              label: `${monthLabel(t.month)}${isPc && t.myEarned ? ` · you ${money(t.myEarned)}` : ''}`,
              value: t.areaMoney,
              highlight: !!t.myEarned,
            }))}
            valuePrefix="$"
          />
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 24 },
  heading: { fontSize: 18, fontWeight: '700', color: theme.colors.text.primary, marginBottom: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  pill: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999,
    borderWidth: 1, borderColor: theme.colors.border.light, backgroundColor: theme.colors.surface,
  },
  pillOn: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  pillText: { fontSize: 13, color: theme.colors.text.secondary },
  pillTextOn: { color: '#fff', fontWeight: '600' },
  card: { marginTop: 12 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: theme.colors.text.primary, marginBottom: 12 },
  notEnough: { fontSize: 13, color: theme.colors.text.tertiary, lineHeight: 19 },
  note: { fontSize: 12, color: theme.colors.text.tertiary, marginTop: 10, lineHeight: 17 },
  error: { color: theme.colors.error, fontSize: 13, marginVertical: 8 },
  rankRow: { marginTop: 14 },
  rankText: { fontSize: 14, color: theme.colors.text.primary, marginBottom: 8 },
  advice: { fontSize: 14, color: theme.colors.text.primary, marginTop: 12, fontWeight: '600' },
  learnRow: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: theme.colors.border.light },
  learnTrade: { fontSize: 14, color: theme.colors.text.primary, fontWeight: '600' },
  mine: { color: theme.colors.primary },
  learnFigs: { fontSize: 12, color: theme.colors.text.secondary, marginTop: 2 },
  trendBtn: { marginTop: 12, alignSelf: 'flex-start', paddingVertical: 6 },
  trendBtnText: { color: theme.colors.primary, fontSize: 14, fontWeight: '600' },
});
