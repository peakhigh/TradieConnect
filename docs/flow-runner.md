# Flow Runner — Step-by-Step Testing in Live Browser Tabs

A test harness that drives the real app in **Orca browser tabs**, one tab per user (for example customer and tradie side by side). It shows each step in an injected panel so a person can watch, pace, retry or skip. Later the same flows run on the iOS and Android emulators.

Status: **built for web, flows F1–F5.** Code in `e2e/flows/`.

## How to run

Needs the emulators (`npm run e2e:emulators`, seeded) and the web app on :8086 started with `.env.e2e`.

```bash
npm run flows -- F1                # Click mode: press Next in the panel of the tab whose turn it is
npm run flows -- F1 F2             # several flows in one run
npm run flows -- all               # F1 to F5 in one run (about 2.5 minutes in Auto mode)
npm run flows -- F3                # one flow on its own: reuses the accounts from the last run and signs them in
npm run flows -- F1 --mode auto    # runs by itself; a failed step drops back to Click mode (Retry / Skip / Stop)
npm run flows -- F1 --from 4       # resume at step 4 in the existing tabs, reusing the last run's accounts
npm run flows -- F1 --reuse        # keep the tabs from the last run instead of opening fresh ones
npm run flows -- close             # close the runner's tabs
npm run flows -- reset             # clean and reseed the emulators
```

- **Tabs:** the first flow of a run closes the tabs the runner opened last time and opens fresh ones, each in a brand-new isolated Orca browser profile (no leftover sign-ins). The second flow onwards reuses those tabs, reopening any that were closed. `--from` and `--reuse` keep the existing tabs.
- The runner records its own tabs and profiles in `e2e/flows/.tabs.json` (git-ignored) and only ever closes or deletes those, never your tabs or another session's.
- Each run writes `report.md` plus one screenshot per step to `e2e/flow-results/<flow>-<time>/` (git-ignored).
- The panel's Auto/Click switch changes mode mid-run.
- Gotchas found while building it:
  - Orca's tab switch plus action is serialised, because some commands act on the active tab.
  - Sign-out empties Firebase's auth store and never deletes the database: a deferred delete signs the next user out.
  - The app keeps visited screens mounted but hidden, so taps and fills always target the *visible* element with a test ID.
  - Uploads: the web app opens the system file picker, so the flow hands the page a generated PNG the next time a picker opens.
  - The emulators use their own temp folder (`.emulator-tmp/`). The shared macOS temp folder was wiped by another project's Storage emulator, which crashed ours.
  - F5 sets the tradie's wallet to $0.20 directly in the emulator (test setup only) to test the low-balance refusal.

---

## 1. Goals

- Test whole user journeys across two (or more) users at once, the way they really happen: the customer posts a job, then the tradie sees it.
- **Two modes:**
  - **Auto:** runs steps with a short pause and stops at the first failure.
  - **Click:** waits for the person to press **Next**. You can switch modes mid-flow.
- Each step is visible: flow name, "Step 3/5", what's about to happen, and the result of the last step.
- **No test code inside the app** (no-mock rule). The panel is injected from outside. The app only gains stable `testID`s where controls lack them.
- Flows are written once as plain data and run on **web now, the emulators later**.

---

## 2. Pieces

| Piece | What it does |
|---|---|
| **Flow files** (`e2e/flows/*.ts`) | Each flow is a list of steps: `{ id, name, actor, describe, actions[], checks[] }`. `actor` names a user slot (`customer`, `tradie`, `admin`). |
| **Runner** (Node, in the terminal) | Assigns each actor to an Orca tab and runs the steps. It acts through `orca browser` commands and checks the page and the emulator data. |
| **Panel** (injected script) | Floating card in each tab: flow, step, description, last result. The acting tab shows **Next · Retry · Skip · Stop · Auto/Click**; the others show "Waiting for the tradie…". |
| **Data checks** | Reads the emulator directly (Firestore REST / firebase-admin) to confirm the backend state, e.g. "wallet has a −$0.50 unlock transaction". |
| **Platform adapter** | `web` (orca browser) now; `emulator` (orca emulator / Maestro) later. Flows only use adapter verbs: `goto`, `tap(testId)`, `fill(testId, value)`, `see(text or testId)`, `wait`. |

**How the panel talks back:** the panel stores the button press in `window.__flow` (`{ command: 'next' | 'retry' | 'skip' | 'stop' | 'auto' | 'click' }`). The runner polls it with `orca browser eval` every ~300 ms. No server, no app change. The panel is re-injected after any full page load.

---

## 3. Things the runner must handle (learned while setting this up)

- **Active-tab quirk:** some `orca browser` commands act on the *active* tab even when given `--page`. Always run `orca browser tab switch --page <id>` before acting in a tab.
- **Separate sessions:** each actor's tab must use a different Orca browser profile, so the sign-ins don't share storage.
- **Phone OTP:** read the code from the Auth emulator's `verificationCodes` API for that number. Then close the "OTP Sent" dialog: click its `OK` inside `[role=dialog]`.
- **Hidden screens:** the app keeps visited tabs mounted but hidden, so text checks must look at **visible** elements only.
- **Emulators only:** before starting, the runner checks that the app is on the emulators (the "Running in emulator mode" banner and the env flags). It refuses to run against production.

---

## 4. First flows (about 5 steps each)

| # | Flow | Actors | Steps |
|---|---|---|---|
| F1 | **Sign up and onboarding** | customer ‖ tradie, then admin | New numbers → pick role → OTP → customer profile ‖ tradie business, trades, postcodes → tradie waits for approval → admin approves → tradie dashboard shows the $10 signup credit |
| F2 | **Job to quote** | customer, tradie | Customer posts a job with photos → tradie finds it with filters → unlocks (−$0.50) → sends a quote → customer's "Needs you" shows the quote |
| F3 | **Hire and chat** | customer, tradie | Customer compares and accepts (shares address and phone) → tradie is notified and sees the contact → messages both ways with unread badges → other quotes marked declined |
| F4 | **Finish and review** | customer, tradie | Customer marks complete and rates 4★ → tradie wallet shows the earning less 5% → tradie's rating updates → customer edits to 5★ → tradie profile shows "edited" |
| F5 | **Money and edge cases** | customer, tradie | Wallet top-up → unlock with too little balance is refused → customer cancels an unlocked job and the tradie is refunded $0.50 → quote edited, then withdrawn → customer edits a job that already has quotes |
| F6 | **Reports** (once v2 ships) | tradie | Before and after F2–F4, check R1/R2 figures move by the expected amounts |

Every step has a UI check and, where money or state changes, a data check.

---

## 5. Open decisions

1. **Admin step in F1:** a third tab for admin; tab 1 temporarily signs in as admin; or the runner approves directly in the data. Recommended: a third tab, so every role is visible.
2. **Chaining:** flows chain (F2 uses the users F1 created), or each starts from fresh seed data. Recommended: chain, with a `reset` command that cleans and reseeds the emulators.
3. **Where Next appears:** only in the acting tab (recommended), or in every tab.
4. **Results:** terminal log only, or also a saved report per run with a screenshot per step. Recommended: both. The report goes in a git-ignored folder.
