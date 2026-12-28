# Build Tasks — Customer & Tradie Modules (Full Functionality)

> Superseded: open items moved to [backlog.md](backlog.md) on 2026-12-28. Kept for history.

A complete, ordered task list to finish both modules with all functionality discussed: chat (room-per-quote), notifications/push, root-level intelligence, tradie reporting/insights, contacts list, and mock-data tooling.

Legend: `[ ]` todo · `[~]` partial/exists-needs-work · `[x]` done

Related design docs: `chat-plan.md`, `notifications-plan.md`, `tradie-reporting.md`, `mock-data-and-scripts.md`, `intelligence-algorithm.md`.

---

## 0. Foundations & Alignment

- [x] Reconcile field names project-wide: device token = `fcmToken`, notification read flag = `read`, add `goto` + `itemId` to notifications (see `notifications-plan.md`).
- [ ] Confirm intelligence lives as flat `intel_*` on `serviceRequests` (root level); remove/deprecate references to a separate `requestIntelligence` collection in code + `data-model.md` + `index.html`. _(partly: code uses flat `intel_*`; steering docs, `index.html` and `firestore.rules` still mention `requestIntelligence`)_
- [x] Add chat config flag to `appConfig.ts`: `chat.openRoomOn = 'quote' | 'accept'` (default `'quote'`).
- [x] Define/refresh TS types: `app/types/index.ts` (ChatRoom, ChatMessage), `app/types/reporting.ts`.

---

## 1. Chat — Room Per Quote

### Backend
- [x] `submitQuote`: create `chatRoom` + first `quote` message + system message; set `quoteStatus: 'pending'`, `participants`.
- [x] `acceptQuote`: set room `quoteStatus`; add system message; mark other quotes rejected + their rooms.
- [x] `onChatMessageCreated`: maintain `lastMessage`, unread counts, push + in-app notification.
- [x] Extend `onChatMessageCreated`: set `lastMessageType`; add notification dedup (`userId+type+itemId+read`).
- [x] Add chat indexes (`participants`+`lastMessageAt`, `participants`+`quoteStatus`+`lastMessageAt`).

### Services / Hooks
- [x] `app/services/chatService.ts` — create room, send message (text/image/document), mark room read, field mapping (`senderId/Name` ↔ `user.id/name`).
- [x] `app/hooks/useChatRooms.ts` — subscribe to rooms for current user.
- [ ] `app/hooks/useChatMessages.ts` — paginated message subscription per room. _(partly: `subscribeToMessages` loads the latest 50; no loading of earlier messages)_

### Components (port from BuildOn)
- [ ] `ChatView.tsx` — FlatList, scroll-anchoring, load-previous, render-by-type. _(partly: built inline in `ChatScreen`; no load-previous)_
- [x] `MessageBubble.tsx` — text/image/document, avatar, time grouping.
- [x] `SystemMessage.tsx` — centered event pill / styled card.
- [x] `QuoteCard.tsx` — exists; switch confirmations to cross-platform `Modal` (no `Alert.alert`); wire into `ChatView` for `type:'quote'`.
- [x] `ChatComposer.tsx` — text input + send + attachment trigger.
- [x] `AttachmentMenu.tsx` — exists; finalize camera/gallery/document + upload.
- [x] ~~`ChatActionButtons.tsx` — role + `quoteStatus` aware (Accept / Not Interested / Reopen) with modals.~~ (obsolete: accept/decline live in `QuoteCard` and the request page; tradies withdraw from My jobs)
- [ ] `ChatFilterBar.tsx` — All / Messages / Quote (adapt BuildOn).

### Screens
- [x] `ChatScreen.tsx` — compose Header + ChatFilterBar + ChatView + ChatActionButtons + ChatComposer.
- [x] Image/document viewing via reused `ImageViewer`/`PhotoModal`.

---

## 2. Contacts / Chat List Screen

- [x] `app/screens/chat/ContactsListScreen.tsx` — list of `chatRooms` (`participants array-contains uid`, `orderBy lastMessageAt desc`). Render "via quotes" → tap → ChatScreen.
- [x] `app/components/chat/ChatRoomCard.tsx` — name, trade+suburb, last-message preview (with type icon), timestamp, unread dot/count, quote-status badge.
- [x] Filters in right-slide `FilterDrawer`: quote status (All/Pending/Accepted/Declined), unread-only, trade, suburb, name search.
- [ ] Sort: Latest / Oldest / Name A–Z.
- [x] Wire Messages tab (CustomerTabs + TradieTabs) → `ContactsListScreen`.
- [x] Empty/loading states (`EmptyState`, `SkeletonLoader`).

---

## 3. Notifications & Push

- [x] `useMobileNotifications.ts` — exists; **invoke after login** so token is saved; verify `fcmToken` lands in Firestore.
- [x] `app/context/NotificationsContext.tsx` — port BuildOn provider (unread counts, message rooms, optimistic markAsRead, web subscribe). Wrap in `App.tsx`.
- [x] `app/components/UI/NotificationsBadge.tsx` — red count badge for nav.
- [x] `MessageNotification.tsx` — unread-message dot (exists; connect to context).
- [x] `app/screens/NotificationsScreen.tsx` + `NotificationItem.tsx` — feed, mark read, mode (unread/latest).
- [x] Backend: notification dedup + clear invalid `fcmToken` on `registration-token-not-registered`.
- [ ] Deep-link routing from tapped push (`goto` + `itemId`) — cold start + warm. _(partly: in-app notification taps route; tapping a push only refreshes)_
- [x] Add dedup index (`userId+type+itemId+read`).
- [x] (Phase 2) Web push: VAPID key + `firebase-messaging-sw.js` + `webPushToken`.

---

## 4. Root-Level Intelligence (serviceRequests)

- [x] `onServiceRequestCreated` initializes `intel_*` + `tradesLower`.
- [x] `unlock` / `submitQuote` / `acceptQuote` recalc `intel_*` (verify all fields per `intelligence-algorithm.md`).
- [ ] Migration: flatten any legacy nested `intelligence`/`budget` objects; backfill `intel_*` + `tradesLower` + `searchKeywords` on existing requests. _(partly: seed writes all fields; no production backfill script)_
- [x] Update `explorerService.ts` + Explorer components to read flat fields only.
- [ ] Remove `requestIntelligence` collection usage after verification. _(partly: no code uses it; rules and docs still list it)_

---

## 5. Tradie Reporting & Insights

### Data model + backend
- [x] Types: `app/types/reporting.ts` + `functions/src/types`.
- [x] `functions/src/modules/reporting/rollups.ts` — increment helpers for `suburbTradeStats`/`suburbStats`/`tradeStats`.
- [x] Hook rollup updates into `onServiceRequestCreated`, `unlock`, `submitQuote`, `acceptQuote`, `complete`.
- [x] Callables: `getMySuburbReport`, `getNearbySuburbReport`, `getSuburbDetail`, `rankSuburbs`, `rankTrades`.
- [x] Nightly scheduled reconciliation function.
- [x] Reporting indexes (see `tradie-reporting.md` §8).
- [x] `suburbAdjacency` build script + collection.

### Frontend
- [x] `useReport` hook (wraps `runCloudFunction`).
- [ ] Chart wrappers: `TrendChart`, `BarComparison`, `DonutShare` (validate `react-native-gifted-charts` on web first). _(partly: `TrendChart` missing; covered by tradie-reporting-v2.md R6)_
- [ ] `ReportFilters` (right drawer), `MetricToggle`, `SuburbStatRow`. _(partly: only `SuburbStatRow`; pickers covered by tradie-reporting-v2.md)_
- [x] `InsightsScreen` — My Market overview + highlight cards (best opportunity / low-competition-high-money).
- [x] `SuburbRankingsScreen` — ranked, sortable, filterable.
- [x] `SuburbDetailScreen` — single suburb deep dive + per-trade table + charts.
- [x] `TradeOpportunityScreen` — trades not offered, ranked by opportunity.
- [x] Add Insights to `TradieTabs` + web route in `AppNavigator`.

---

## 6. Customer Module Completion

- [x] CustomerDashboard — stats + active requests (verify against seeded data).
- [x] ~~PostRequestScreen — multi-step; wire mock uploads via `EXPO_PUBLIC_USE_MOCKS`.~~ (obsolete: screen works; no mock mode, uploads use the Storage emulator)
- [x] RequestDetailScreen — quotes list, accept/decline, status actions, rating form on complete.
- [~] CustomerHistoryScreen — filters + read-only detail. _(partly: shows price and rating; no filters, cards do not open the job)_
- [x] Messages → `ContactsListScreen` + ChatScreen (shared).
- [~] CustomerProfileScreen — personal info, address book, notification prefs. _(partly: one saved address, no address book)_
- [x] `completeServiceRequest` + rating flow end-to-end (cross-platform modal).
- [x] Cancel request flow (cross-platform confirm modal).

---

## 7. Tradie Module Completion

- [x] TradieDashboard — wallet balance, stats, recent activity.
- [x] Explorer — locked/unlocked cards, intelligence, progressive batch scroll, right filter drawer.
- [x] SubmitQuoteScreen — intelligence panel + submit.
- [x] WalletScreen — balance, recharge, transaction history.
- [x] TradieHistoryScreen — quotes + completed jobs tabs.
- [x] Insights/reporting screens (section 5).
- [x] Messages → shared chat.
- [x] Onboarding steps — verify $10 bonus credit + `onboardingCompleted`.

---

## 8. Mock Data, Seeding & Cleanup

- [x] `scripts/seed/seedUsers.js`
- [x] `scripts/seed/seedRequestsAndQuotes.js` (lifecycle + `intel_*` + 90-day date spread)
- [x] `scripts/seed/seedChat.js`
- [x] `scripts/seed/seedNotifications.js`
- [x] `scripts/seed/seedAll.js` (orchestrator)
- [x] `scripts/backfillReportingRollups.js`
- [x] `scripts/clean/cleanAll.js` + `cleanCollection.js` (tag `seed:true`, project allowlist + `--yes` guardrail)
- [x] npm scripts: `seed:all`, `seed:reset`, `seed:rollups`, `seed:adjacency`, `clean:all`
- [x] ~~Mock file-upload path behind `EXPO_PUBLIC_USE_MOCKS`~~ (obsolete: no mock mode; see no-mock-rule.md)
- [ ] Full render/QA pass across all roles on web + native; verify empty states after cleanup. _(partly: web covered by Playwright + flows; native and empty states not done)_

---

## 9. Cross-Cutting / Done-Definition

- [x] ~~Every new UI: Gluestack + NativeWind + Styled Components, responsive, no new UI libs (charts are the one documented exception).~~ (obsolete: standing rule now in `.kiro/steering/`; NativeWind no longer used)
- [x] ~~Drawers slide from right; dropdowns open beneath trigger; confirmations use cross-platform `Modal` (no `Alert.alert` / `window.confirm`).~~ (obsolete: standing rule in `.kiro/steering/ui-interaction-rules.md` and `modal-pattern.md`)
- [x] ~~All Firebase calls wrapped in try/catch + Toast; loading + error + empty states.~~ (obsolete: standing rule in `.kiro/steering/coding-standards.md`)
- [x] Sensitive ops (money, contact sharing, quote lifecycle) via callable Cloud Functions only.
- [ ] Verified on iOS, Android, and Web. _(partly: web only)_
- [ ] Deploy: indexes (`deploy:indexes`), rules (`deploy:rules`), functions (`deploy:functions`). _(partly: indexes deployed; rest not checked)_
