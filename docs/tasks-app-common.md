# App-Common — Completion Task List

> Superseded: open items moved to [backlog.md](backlog.md) on 2026-12-28. Kept for history.

Shared infrastructure, services, navigation, backend, and cross-cutting concerns that both the customer and tradie modules depend on. Derived from a code scan (June 2026).

Legend: `[ ]` todo · `[~]` exists but incomplete/stubbed · `[x]` done

---

## Current State (scan summary)

| Area | Where | State |
|------|-------|-------|
| App entry | `App.tsx` | `[x]` ErrorBoundary + Alert + Auth + User providers wired (no Notifications provider yet) |
| Navigation | `navigation/*` | `[~]` Custom web-sidebar + mobile-tabs working; `Notifications`/`Settings`/`Help` render **blank placeholders**; web `linking` config missing Messages/Chat/Wallet/Insights routes |
| Auth | `context/AuthContext.tsx`, `screens/auth/LoginScreen.tsx` (594) | `[~]` Phone OTP; `SignupScreen` is just a re-export of `LoginScreen` |
| User data | `context/UserContext.tsx` | `[~]` **quotes/messages/unread hardcoded empty** — see customer tasks |
| Cloud Functions | `functions/src/index.ts` (12) | `[~]` 8 functions exported; **no `declineQuote`, no `rateTradie`, no reporting, no token-based notifications dedup** |
| Notifications | `hooks/useMobileNotifications.ts`, `functions/.../sendPush.ts`, `onMessageCreated.ts` | `[~]` Hook exists but **not invoked after login**; no `NotificationsContext`; field-name mismatches |
| Intelligence | `functions/.../intelligence.ts`, `onCreate.ts` | `[~]` Flat `intel_*` implemented; verify all writers consistent; legacy `requestIntelligence` references remain |
| Explorer service | `services/explorerService.ts` + `optimizedExplorerService.ts` + `explorerServiceWithFallback.ts` (2 lines) | `[~]` Multiple variants — consolidate |
| Admin | `screens/admin/AdminDashboard.tsx` (308) | `[~]` **Almost entirely stubs** (`coming soon`), revenue/unlocks hardcoded 0 |
| Indexes | `firestore.indexes.json` | `[~]` Large; missing chat/reporting/dedup indexes |
| Scripts | `scripts/*` | `[~]` Seed/migrate scripts predate chat/notifications/reporting |

---

## 1. Data & Context

- [x] Fix `UserContext` mock data (quotes/messages/unread) — wire to Firestore (also in customer tasks; it's shared infra).
- [x] Add `NotificationsContext` (port BuildOn provider) and wrap in `App.tsx`; expose unread counts app-wide.
- [x] Invoke `useMobileNotifications` after login so `fcmToken` is stored.
- [x] Standardize field names: device token `fcmToken`, notification read flag `read`, add `goto`+`itemId` (see `notifications-plan.md`).

## 2. Navigation

- [x] Build or remove the blank `Notifications`, `Settings`, `Help` placeholder screens in `CustomerTabs`/`TradieTabs`.
- [x] Extend web `linking` config: Messages, Chat, Wallet, Insights, Interests, SubmitQuote routes.
- [x] Add Insights route/tab for tradie.
- [x] Consider a real `NotificationsScreen` shared by both roles.
- [ ] Verify deep-link routing from tapped push (`goto`+`itemId`) cold-start + warm. _(partly: in-app notification taps route; tapping a push only refreshes)_

## 3. Auth

- [x] ~~`SignupScreen` is a stub re-export of `LoginScreen` — implement a true signup/role flow or remove the separate route.~~ (obsolete: phone OTP handles new and existing users; role picked on `UserTypeSelection`)
- [x] Confirm role selection + new-user creation path; reCAPTCHA on web, native phone auth on mobile.
- [x] Session persistence + `refreshUser()` verified across reloads (web localStorage).

## 4. Cloud Functions (backend completeness)

- [x] `onServiceRequestCreated`, `unlockServiceRequest`, `submitQuote`, `acceptQuote`, `rechargeWallet`, `completeServiceRequest`, `sendPushNotification`, `onChatMessageCreated`.
- [x] `declineQuote` — customer declines a single quote (status `rejected`, system msg, notify).
- [x] `rateTradie` — `completeServiceRequest` writes rating/review + updates tradie aggregate (`rating`, `totalJobs`).
- [x] Reporting: `rollups.ts` helpers + hook into request/quote functions + nightly `reconcileRollups` scheduled fn + read callables (see `tradie-reporting.md`).
- [x] Notification dedup in `onChatMessageCreated` (skip if unread `userId+type+itemId` exists) + clear invalid `fcmToken` on send error.
- [x] Admin callables: user management (suspend/verify), financial aggregates (revenue, unlocks).
- [x] `deleteUserData` callable for account deletion (BuildOn has one).

## 5. Intelligence Cleanup

- [x] Confirm `intel_*` written consistently by `onCreate`, `unlock`, `submitQuote`, `acceptQuote`, `complete`.
- [ ] Remove/migrate any legacy `requestIntelligence` collection usage; align `data-model.md` + `index.html`. _(partly: no code uses it; steering docs, `index.html` and `firestore.rules` still mention it)_
- [ ] Backfill `intel_*` + `tradesLower` + `searchKeywords` on existing requests (migration script). _(partly: seed writes all fields; no production backfill script)_

## 6. Services Consolidation

- [x] Consolidated explorer services — removed `optimizedExplorerService.ts` + `explorerServiceWithFallback.ts`; `explorerService.ts` is the single source.
- [x] Add `chatService.ts` (create room, send message, mark read, field mapping) — currently chat logic is inline in screens.
- [x] Add `reportingService.ts` / `useReport` hook.
- [x] Sensitive calls go through `runCloudFunction` (try/catch + `parseFirebaseError`).

## 7. Admin Module (currently stubbed)

- [ ] Replace `coming soon` handlers with real screens: User Management, Accounts, Money/Transactions. _(partly: dashboard has approvals, recent users with suspend, and totals; no full user list or transactions screen)_
- [x] Real revenue + unlock totals from `walletTransactions` (currently hardcoded 0).
- [x] Tradie approval flow (`isApproved`).
- [x] Reports (user/financial/performance) — wire to real aggregates or remove buttons.
- [ ] Recent activity monitoring.

## 8. Firestore Indexes & Rules

- [x] Add chat indexes (`participants`+`lastMessageAt`, `participants`+`quoteStatus`+`lastMessageAt`).
- [x] Add notification dedup index (`userId`+`type`+`itemId`+`read`).
- [x] Add reporting indexes (see `tradie-reporting.md` §8).
- [x] Review `firestore.rules` for new collections (`chatRooms`, `messages`, reporting rollups, `ratings`).
- [ ] Prune redundant/duplicate serviceRequests indexes (there are several near-duplicates). _(partly: new index set deployed; 68 old ones still live, see backlog)_

## 9. Mock Data, Seeding & Cleanup (see `mock-data-and-scripts.md`)

- [x] Seed scripts: users, requests+quotes (lifecycle + `intel_*` + 90-day spread), chat, notifications.
- [x] Reporting rollup backfill + `suburbAdjacency` build scripts.
- [x] Cleanup scripts (tag `seed:true`, project allowlist + `--yes` guardrail).
- [x] npm scripts: `seed:all`, `seed:reset`, `seed:rollups`, `seed:adjacency`, `clean:all`.
- [x] ~~Mock file-upload path behind `EXPO_PUBLIC_USE_MOCKS` (FileUpload already supports it; wire into PostRequest + chat).~~ (obsolete: no mock mode; uploads use the Storage emulator)

## 10. Cross-Cutting Standards (Definition of Done for every task)

- [x] ~~UI built with Gluestack UI + NativeWind + Styled Components, responsive, no new UI libs (charts = documented exception).~~ (obsolete: standing rule now in `.kiro/steering/`; NativeWind no longer used)
- [x] ~~Drawers slide from the right; dropdowns open beneath trigger.~~ (obsolete: standing rule in `.kiro/steering/ui-interaction-rules.md`)
- [x] All OK/Cancel/destructive confirmations use the cross-platform `Modal` pattern — **no `Alert.alert` / `window.confirm`** (audit existing `showAlert` usages).
- [x] ~~Loading + error + empty states on every data view.~~ (obsolete: standing rule in `.kiro/steering/coding-standards.md`)
- [x] Sensitive ops (money, contact sharing, quote lifecycle, ratings) via callable Cloud Functions only.
- [ ] Strict TypeScript types for props, docs, function payloads. _(partly: 59 old TS errors and 36 `(user as any)` casts remain)_
- [ ] Verified on iOS, Android, and Web. _(partly: web only)_
- [ ] Deploy: `deploy:indexes`, `deploy:rules`, `deploy:functions`, `deploy:hosting`. _(partly: indexes deployed; rest not checked)_

## 11. Cleanup / Tech Debt

- [x] Remove legacy duplicates: `customer/MessagesScreen.tsx`, `tradie/ServiceRequestExplorer.tsx`, `explorerServiceWithFallback.ts`.
- [x] Remove debug `console.log` in `AppNavigator` (auth state logs).
- [ ] Reconcile two theme files (`theme.ts` vs `theme.js`).
- [ ] Audit `(user as any)` casts — tighten `User`/`Customer`/`Tradie` types in `app/types`. _(partly: 36 `(user as any)` casts remain)_
