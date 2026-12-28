# Backlog

Issues and ideas noted while testing, to work on later in batches.
Add items as they come up; tick them off (`[x]`) when done, with the commit.

---

## Design rules (apply to every redesign below)

- Trendier, simpler look.
- Desktop: make real use of the space. Phone and tablet: tailored layouts, not shrunk desktop.
- Fewer clicks to get things done.
- Reveal things step by step instead of showing every option at once.
- Build from shared components.

## Customer

- [x] **Dashboard redesign** — follow the design rules above. _(done 2026-12-28)_
- [x] **First sign-in question screen** — one short screen after a customer's first sign-in: first name (required) and home postcode (pre-fills their jobs, can be changed per job). Nothing more. _(done 2026-12-28)_

## Tradie

- [x] **Onboarding: date picker** opens at full width. _(done 2026-12-28)_
- [ ] **Onboarding: wider areas** — let tradies pick whole regions (all of Sydney, Western Sydney, North Sydney, etc.) instead of postcodes one by one. Same idea for other countries.
- [x] **Onboarding: last step** — why are so many options selected by default? _(done 2026-12-28)_
- [x] **Dashboard redesign** — follow the design rules above. _(done 2026-12-28)_
- [x] **My jobs: "Completed Jobs" tab also holds jobs still in progress.** A job the tradie has just won (not finished) is listed under "Completed Jobs". Needs its own "Won / In progress" place. _(found by F3)_ _(done 2026-12-28)_
- [x] **My jobs: contact details behind an extra click.** After being hired, the tradie must press "Show contact details" to see the address and phone. Show them straight away (fewer clicks). _(found by F3)_ _(done 2026-12-28)_
- [ ] **New jobs feed** — a full-screen, one-job-at-a-time feed of new matching jobs (phone first), opened from "N new jobs for you" on the dashboard. Up/down moves between jobs, left/right moves through each job, with Unlock & quote / Save / Share / Not for me (with undo). Explorer stays a list; filtered results get "View as cards". See [decisions.md](decisions.md) (2026-12-28).

## Product questions

- [ ] **New jobs feed: photos before unlock, and the Message button.** Two open points in [decisions.md](decisions.md) (2026-12-28).
- [ ] **Reporting v2: postcode dataset.** "Where to expand" (R4) and the city/region level need a postcode list with coordinates and regions. Suggested: GeoNames postal codes (CC BY 4.0, ~100 countries; covers the global need too), optionally ABS files for finer Australian regions. Confirm the source and the attribution line. _(see docs/tradie-reporting-v2.md §8)_
- [ ] **Old test data in production.** Production holds 56 jobs (34 expired, 22 assigned) and 339 quotes from Sep 2025, marked `mock: true` and in an old layout (`requestId`, status `pending`). They don't show up in the reports. Keep or delete?
- [ ] **Postcodes are Australian-only.** Jobs, reports and states assume 4-digit Australian postcodes. For a global app: store a country with each postcode, and get state/region/coordinates from one worldwide dataset (see the postcode-data question above).
- [ ] **Refund after withdrawing.** If a tradie withdraws their own quote and the customer later cancels the job, the tradie still gets the $0.50 unlock fee back. Intended? _(found by F5)_

## Admin

_(nothing yet)_

## Testing / flow runner

- [ ] Extend the flows to the iOS and Android emulators.
- [ ] **Check the current app on iOS and Android.** Not done since the redesign: the Android emulator is shared with other projects, the installed Android build is from 3 Nov (SDK 58 copy), no iOS simulator has the app, and native builds can exceed Laptop Guard's 4 GB limit. Needs a planned session.

---

## Carried over from earlier work (not yet decided)

- [ ] 59 older TypeScript errors (mostly style font weights typed as plain strings) in onboarding screens and shared UI components.
- [x] Playwright tests T2/T3 skip themselves: point them at the new unlock test ID (`btn-unlock-<jobId>`, added for the flows). _(done 2026-12-28)_
- [ ] 68 old Firestore indexes still deployed in production (left in place when the new ones were deployed).
- [ ] Payments are not live in production (`PAYMENTS_LIVE=false`), so wallet top-ups are dev credits.
- [ ] Unused `nativewind` / `tailwind` packages still in `package.json`.
- [ ] Other projects' Storage emulators share macOS's temp folder (`$TMPDIR/firebase/storage`) and can wipe each other's files. TradieConnect now uses its own (`.emulator-tmp/`); do the same in buildon, educator, tripsNtrucks, olx-clone.
- [ ] Ports: olx-clone still uses Firebase's default helper ports, and the copies (`TradieConnect-sdk58`, `educator-native`) share their original's ports. See `../PORTS.md`.

---

## From the old task lists (checked against the code 2026-12-28)

Still open after checking `pending-tasks.md`, `roadmap.md`, `tasks.md` and `tasks-*-module.md` against the code. Reporting items covered by [tradie-reporting-v2.md](tradie-reporting-v2.md) are left out.

### Customer

- [x] **Open a job from History** — History cards show the price and rating, but tapping one does nothing. Open the read-only job page (and its chat). History also has no filters. _(done 2026-12-28)_
- [x] **Saved addresses** — the profile keeps one address. There's no list of saved addresses to pick from when posting a job or accepting a quote. _(done 2026-12-28)_

### Tradie

- [x] **Low-balance banner** — show a warning the tradie can dismiss when their wallet is below one unlock fee. _(done 2026-12-28)_
- [x] **Quote start date picker** — Submit quote asks for the start date as typed text (`YYYY-MM-DD`). Use the shared date picker. _(done 2026-12-28)_
- [x] **My jobs: finished job details** — finished jobs show the quote amount only. Show the final price and the customer's rating, and let a card open the job and its chat. _(done 2026-12-28)_
- [x] **Public profile preview** — let a tradie see their profile the way customers see it. _(done 2026-12-28)_
- [x] **Edit ABN and insurance** — the profile edits business name, licence, trades and areas. ABN and insurance can only be set during onboarding. _(done 2026-12-28)_

### Chat & notifications

- [ ] **Tapping a push opens the right screen** — taps in the in-app feed go to the chat or job. Tapping a phone push (app closed or in the background) only refreshes. Handle both cold start and warm.
- [x] **Load earlier messages** — a chat shows only the latest 50 messages, with no way to scroll back further. _(done 2026-12-28)_
- [ ] **SMS invites** — invite tradies who aren't on the app by SMS (BuildOn used MSG91; pick a provider that works in Australia).

### Admin

- [x] **Full user and money screens** — the dashboard has approvals, recent users (with suspend) and totals. There's no searchable list of all users and no list of transactions. _(done 2026-12-28)_
- [x] **Activity feed** — no view of recent jobs, unlocks and payments across the platform. _(done 2026-12-28)_

### Platform / infra

- [ ] **Old `requestIntelligence` mentions** — the code uses flat `intel_*` fields, but `.kiro/steering/` (architecture-decisions, cloud-functions, common-tasks, data-model), `docs/index.html` and `firestore.rules` still describe the old collection.
- [ ] **Backfill older production jobs** — no script fills `intel_*`, `tradesLower` and `searchKeywords` on jobs created before these fields existed (only the old `scripts/migrate-search-keywords.js`). Needed only if production has such jobs.
- [ ] **App Check** — still commented out in `app/services/firebase.ts`. BuildOn's server-side query callable (which relies on it) is not ported either.
- [ ] **One write trigger per collection** — idea from BuildOn: route all Firestore writes through one trigger instead of separate ones. Optional tidy-up.
- [ ] **Two theme files** — `app/theme/theme.ts` and `app/theme/theme.js` both exist; imports of `theme/theme` can pick either.
- [ ] **`(user as any)` casts** — 36 left in `app/`. Tighten the `User` / `Customer` / `Tradie` types.
- [ ] **Marketing site** — only the in-app home page exists. No separate static site.
- [ ] **Production matches the code** — hosting was deployed on 2026-12-28 (commit `0e4ffc8`) and indexes earlier; nobody has checked that rules and functions in production match the code. Reporting v2 functions deployed 2026-12-28. Deploy only with approval.

### Testing

- [ ] **Empty screens** — check every screen with no data (after `npm run clean`), for both roles.
