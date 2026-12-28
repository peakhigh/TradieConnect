import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput } from 'react-native';
import { Plus, Search, ClipboardList, X } from 'lucide-react-native';
import { SimpleButton as Button } from '../../components/UI/SimpleButton';
import { SkeletonLoader } from '../../components/UI/SkeletonLoader';
import { useAlert } from '../../components/UI/AlertProvider';
import { Page, Card, Section, Grid } from '../../components/layout';
import { CompleteJobModal } from '../../components/customer/CompleteJobModal';
import {
  AttentionList, JobRow, JobCard, JobHandlers, StageTiles, NewJobTile,
} from '../../components/customer/dashboard/JobParts';
import { DashboardHero } from '../../components/customer/dashboard/DashboardHero';
import {
  buildJobs, buildAttention, sortJobs, matchesSearch,
  JobStage, JobView, STAGE_LABELS, STAGE_ORDER, LIGHT_MODE_MAX_JOBS,
} from '../../components/customer/dashboard/jobModel';
import RequestDetailScreen from './RequestDetailScreen';
import { useUser } from '../../context/UserContext';
import { useAuth } from '../../context/AuthContext';
import { useFetchDocs } from '../../hooks/useFetchDocs';
import { useResponsive } from '../../hooks/useResponsive';
import { useScreenNavigation } from '../../navigation/NavigationContext';
import { formatCurrency } from '../../utils/helpers';
import { theme } from '../../theme/theme';

const PAGE_SIZE = 12;
const RECENT_DONE = 10;

/**
 * Customer home. Answers "does anything need me?" first, then "where is each
 * job at?". Customers with a few jobs get roomy cards; busy customers get a
 * "Needs you" list plus stage tabs, and on wide screens the selected job opens
 * in a side panel. All data comes from UserContext's existing listeners plus
 * one small listener for recently completed jobs.
 */
export default function CustomerDashboard() {
  const { user, successMessage, clearSuccessMessage } = useAuth();
  const { serviceRequests, quotes, chatRooms, loading } = useUser();
  const navigation = useScreenNavigation();
  const { showAlert } = useAlert();
  const { isWide, isPhone, isDesktop } = useResponsive();

  const [tab, setTab] = useState<JobStage | null>(null);
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [completing, setCompleting] = useState<JobView | null>(null);

  useEffect(() => {
    if (successMessage) {
      showAlert('Success', successMessage, undefined, { tone: 'success' });
      clearSuccessMessage();
    }
  }, [successMessage, clearSuccessMessage]);

  const { documents: completedDocs } = useFetchDocs<any>({
    collectionName: 'serviceRequests',
    wheres: [
      ['customerId', '==', user?.id || ''],
      ['status', '==', 'completed'],
    ],
    orderBys: [['createdAt', 'desc']],
    limitCount: RECENT_DONE,
    subscribe: true,
  });

  const jobs = useMemo(
    () => buildJobs(serviceRequests, quotes, chatRooms, completedDocs),
    [serviceRequests, quotes, chatRooms, completedDocs]
  );
  const active = useMemo(() => sortJobs(jobs.filter((j) => j.stage !== 'done')), [jobs]);
  const done = useMemo(() => sortJobs(jobs.filter((j) => j.stage === 'done')), [jobs]);
  const attention = useMemo(() => buildAttention(jobs, formatCurrency), [jobs]);
  const counts = useMemo(() => {
    const c: Record<JobStage, number> = { quotes: 0, progress: 0, waiting: 0, done: 0 };
    jobs.forEach((j) => { c[j.stage] += 1; });
    return c;
  }, [jobs]);

  const light = active.length <= LIGHT_MODE_MAX_JOBS;
  const sidePanel = isWide && !light;

  // Default tab: the first stage that has jobs, decisions first.
  const currentTab: JobStage = tab ?? STAGE_ORDER.find((s) => counts[s] > 0) ?? 'quotes';
  const tabJobs = useMemo(
    () => (currentTab === 'done' ? done : active.filter((j) => j.stage === currentTab)).filter((j) => matchesSearch(j, search)),
    [active, done, currentTab, search]
  );
  const shownJobs = tabJobs.slice(0, visibleCount);

  // Side panel: keep the chosen job, else the first thing that needs the customer.
  const panelJobId = sidePanel
    ? (selectedId && jobs.some((j) => j.id === selectedId) ? selectedId : attention[0]?.job.id || tabJobs[0]?.id || null)
    : null;

  const openJob = (job: JobView) => {
    if (sidePanel) setSelectedId(job.id);
    else navigation.navigate('RequestDetail', { requestId: job.id });
  };
  const handlers: JobHandlers = {
    onOpen: openJob,
    onCompare: openJob,
    onMessage: (job) => navigation.navigate('Messages', { requestId: job.id }),
    onComplete: (job) => setCompleting(job),
    onEdit: (job) => navigation.navigate('PostRequest' as never, { editRequestId: job.id }),
    onShowWaiting: () => { setTab('waiting'); setSearch(''); setVisibleCount(PAGE_SIZE); },
  };
  const postJob = (trade?: string) =>
    navigation.navigate('PostRequest' as never, trade ? { trade } : undefined);
  const pickStage = (stage: JobStage) => { setTab(stage); setVisibleCount(PAGE_SIZE); };

  const greeting = user?.firstName ? `Hi ${user.firstName}` : 'Welcome';
  const status = loading
    ? undefined
    : attention.length > 0
      ? `${attention.length} ${attention.length === 1 ? 'thing needs' : 'things need'} you.`
      : active.length > 0
        ? "You're all caught up."
        : 'Post a job and local tradies will send you quotes.';

  const hero = <DashboardHero greeting={greeting} status={status} onPostJob={postJob} compact={sidePanel} />;

  const completeModal = (
    <CompleteJobModal
      visible={!!completing}
      onClose={() => setCompleting(null)}
      serviceRequestId={completing?.id || ''}
      tradeLabel={completing?.trade}
    />
  );

  if (loading) {
    return (
      <Page maxWidth={1280}>
        {hero}
        <SkeletonLoader type="card" count={3} />
      </Page>
    );
  }

  // --- No jobs at all ---
  if (active.length === 0 && done.length === 0) {
    return (
      <Page maxWidth={1280}>
        {hero}
        <Card style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <ClipboardList size={28} color={theme.colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>Get your first quotes</Text>
          <Text style={styles.emptyText}>
            Pick a trade above or describe the job, add a few photos, and tradies near you send quotes. Posting is free.
          </Text>
          <Button title="Post a job" onPress={() => postJob()} style={styles.emptyBtn} leftIcon={<Plus size={18} color="#FFFFFF" />} />
        </Card>
      </Page>
    );
  }

  const recent = done.length > 0 ? (
    <Section title="Recently completed" actionLabel="See all" onAction={() => navigation.navigate('History' as never)}>
      <Card padding={0} style={styles.listCard}>
        {done.slice(0, isDesktop ? 4 : 3).map((job, i) => (
          <JobRow key={job.id} job={job} handlers={handlers} first={i === 0} />
        ))}
      </Card>
    </Section>
  ) : null;

  // --- Light: a few jobs, one roomy card each, side by side on wide screens ---
  if (light) {
    return (
      <Page maxWidth={1280}>
        {hero}
        <Section title={active.length ? 'Your jobs' : 'No open jobs'} count={active.length || undefined}>
          <Grid columns={{ phone: 1, tablet: 2, desktop: 2, wide: 3 }} gap={16}>
            {active.map((job) => <JobCard key={job.id} job={job} handlers={handlers} />)}
            <NewJobTile key="new" onPress={() => postJob()} />
          </Grid>
        </Section>
        {recent ? <View style={styles.recent}>{recent}</View> : null}
        {completeModal}
      </Page>
    );
  }

  // --- Busy: stage tiles → that stage's jobs; "Needs you" alongside ---
  const tiles = (
    <StageTiles
      counts={counts}
      current={currentTab}
      onPick={pickStage}
      doneLabel={counts.done >= RECENT_DONE ? `${RECENT_DONE}+` : undefined}
    />
  );

  const searchBox = (
    <View style={styles.search}>
      <Search size={16} color={theme.colors.text.tertiary} />
      <TextInput
        value={search}
        onChangeText={(t) => { setSearch(t); setVisibleCount(PAGE_SIZE); }}
        placeholder="Search by trade, description or postcode"
        placeholderTextColor={theme.colors.text.tertiary}
        style={styles.searchInput}
        testID="input-search-jobs-input"
        autoCorrect={false}
      />
      {search ? (
        <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityLabel="Clear search">
          <X size={16} color={theme.colors.text.tertiary} />
        </Pressable>
      ) : null}
    </View>
  );

  const list = (
    <>
      <View style={styles.listHead}>
        <Text style={styles.listTitle}>{STAGE_LABELS[currentTab]}</Text>
        <Text style={styles.listCount}>{tabJobs.length}</Text>
      </View>
      {searchBox}
      {tabJobs.length === 0 ? (
        <Text style={styles.noMatch}>
          {search ? `No ${STAGE_LABELS[currentTab].toLowerCase()} match "${search}".` : `Nothing in ${STAGE_LABELS[currentTab].toLowerCase()}.`}
        </Text>
      ) : (
        <Card padding={0} style={styles.listCard}>
          {shownJobs.map((job, i) => (
            <JobRow key={job.id} job={job} handlers={handlers} first={i === 0} selected={job.id === panelJobId} />
          ))}
        </Card>
      )}
      {tabJobs.length > visibleCount ? (
        <Button
          title={`Show more (${tabJobs.length - visibleCount} left)`}
          onPress={() => setVisibleCount((n) => n + PAGE_SIZE)}
          variant="outline"
          fullWidth
          style={styles.more}
        />
      ) : null}
      {currentTab === 'done' ? (
        <Pressable onPress={() => navigation.navigate('History' as never)} style={styles.historyLink} accessibilityRole="link">
          <Text style={styles.historyLinkText}>See all completed jobs in History</Text>
        </Pressable>
      ) : null}
    </>
  );

  if (sidePanel) {
    return (
      <Page maxWidth={1560} scroll={false}>
        {hero}
        {tiles}
        <View style={styles.split}>
          <ScrollView style={styles.listPane} contentContainerStyle={styles.listPaneContent} showsVerticalScrollIndicator={false}>
            <AttentionList items={attention} handlers={handlers} />
            {list}
          </ScrollView>
          <View style={styles.detailPane}>
            {panelJobId ? (
              <RequestDetailScreen key={panelJobId} requestId={panelJobId} embedded />
            ) : (
              <View style={styles.detailEmpty}>
                <Text style={styles.emptyText}>Pick a job to see its details and quotes.</Text>
              </View>
            )}
          </View>
        </View>
        {completeModal}
      </Page>
    );
  }

  if (isDesktop) {
    // Desktop without room for the detail panel: the list in the main column,
    // "Needs you" and recent jobs in a side rail.
    return (
      <Page maxWidth={1280}>
        {hero}
        {tiles}
        <View style={styles.columns}>
          <View style={styles.mainCol}>{list}</View>
          <View style={styles.railCol}>
            <AttentionList items={attention} handlers={handlers} />
            {currentTab !== 'done' ? recent : null}
          </View>
        </View>
        {completeModal}
      </Page>
    );
  }

  return (
    <Page maxWidth={isPhone ? undefined : 960}>
      {hero}
      <AttentionList items={attention} handlers={handlers} />
      {tiles}
      {list}
      {completeModal}
    </Page>
  );
}

const styles = StyleSheet.create({
  emptyCard: { alignItems: 'center', paddingVertical: 40 },
  emptyIcon: {
    width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.colors.primaryLight, marginBottom: 14,
  },
  emptyTitle: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text.primary, textAlign: 'center' },
  emptyText: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, textAlign: 'center', marginTop: 6, maxWidth: 420, lineHeight: 20 },
  emptyBtn: { marginTop: 18 },
  recent: { marginTop: 28 },
  listCard: { overflow: 'hidden' },

  listHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 10 },
  listTitle: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text.primary },
  listCount: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.text.tertiary },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  mainCol: { flex: 1.6, minWidth: 0 },
  railCol: { flex: 1, minWidth: 0 },

  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 42, paddingHorizontal: 12, marginBottom: 12,
    borderRadius: 10, borderWidth: 1, borderColor: theme.colors.border.light, backgroundColor: theme.colors.surface,
  },
  searchInput: { flex: 1, fontSize: theme.fontSize.sm, color: theme.colors.text.primary, paddingVertical: 0, outlineStyle: 'none' } as any,
  noMatch: { fontSize: theme.fontSize.sm, color: theme.colors.text.tertiary, paddingVertical: 24, textAlign: 'center' },
  more: { marginTop: 12 },
  historyLink: { alignItems: 'center', paddingVertical: 14 },
  historyLinkText: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.primary },

  split: { flex: 1, flexDirection: 'row', gap: 24, minHeight: 0 },
  listPane: { width: 480, flexGrow: 0, flexShrink: 0 },
  listPaneContent: { paddingBottom: 24 },
  detailPane: {
    flex: 1, minWidth: 0, borderRadius: 16, overflow: 'hidden',
    borderWidth: 1, borderColor: theme.colors.border.light, backgroundColor: theme.colors.background,
  },
  detailEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
