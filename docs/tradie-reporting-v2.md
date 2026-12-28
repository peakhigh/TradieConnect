# Tradie Reporting v2 — Personal Standing, Price Gaps and Growth

Extends [tradie-reporting.md](tradie-reporting.md) (the area-level rollups that ship today). v2 adds what a tradie asks about **themselves**: where they stand in a postcode for a trade, why they lose jobs, and where to grow. Same rule as v1: **compute on write, read a handful of small docs**. No report ever scans `serviceRequests` or `quotes`.

Status: **live in production since 2026-12-28**, except R4 and the city/region level, which wait for a postcode dataset (§8). Switched on by `config/reporting.v2Enabled`. Tested by flow F6 and the emulator.

### What was built, and how it differs from the plan

- **One mechanism for every event.** Instead of separate increments in unlock, quote, accept, complete and refund, two triggers (`reportingOnRequestWrite`, `reportingOnQuoteWrite`) recompute a job's whole contribution from the job and its quotes, and apply only the difference from the last one (stored in `reportingJobFacts`). It covers edits, withdrawals, declines, cancellations, expiry and deleted accounts too, it can't double-count, and running it over all jobs is the backfill (`adminBackfillReportingV2`, dry run by default).
- **Monthly buckets** go on `suburbTradeStats` only (what the reports read). The `all` docs keep their v1 keys, so the `pc-` prefix rename wasn't needed.
- **Gap fields** are flat: `gapLt5`, `gap5to10`, `gap10to20`, `gapGt20`, `cheaperButLost`.
- **Rank by money** uses the value of jobs won (`wonValue`); earnings only arrive when a job is completed.
- **State and Australia** come from Australia Post's postcode ranges, so they need no extra data. City/region waits for the ABS table.
- **"Trades to learn"** lists every trade in the postcode, busiest per active tradie first.
- **Not built: R4 Where to expand**, because the app only has exact centre points for 9 postcodes, so a "within 10 km" list would be wrong. It needs a real postcode-coordinates dataset.

### Turning it on in production (done 2026-12-28)

1. `npm run deploy:functions` and `npm run deploy:indexes`.
2. `node bin/data/reportingV2.js --project tradie-mate-f852a backfill` (dry run), then add `--apply`. It uses your gcloud login and writes report stats only.
3. `node bin/data/reportingV2.js --project tradie-mate-f852a build` once (afterwards it runs nightly at 03:30).
4. `node bin/data/reportingV2.js --project tradie-mate-f852a enable` (`--off` to hide it again), then deploy hosting.

---

## 1. Decisions (agreed 2026-12-26)

| Topic | Decision |
|---|---|
| Area unit | **Postcode.** Jobs store a postcode; suburb names are not used for keys. |
| Time windows | Tradie picks **This month · Last 90 days · All time**. Default **Last 90 days**. |
| Rank | Tradie picks **by total money** (default) or **by number of jobs**. |
| Levels | Postcode, then city/region, state and Australia, all built from postcode data. |
| Unlock refunds | Only when a live job is cancelled, expires or its customer closes their account. Never when another tradie is hired (see `.kiro/steering/project-overview.md`). Losing is the signal the "Why I lose" report turns into advice. |
| Day 1 | Each figure has a minimum-data threshold (§6). Below it the report says "Not enough data yet"; it switches on by itself when the data arrives. |

---

## 2. Questions the reports answer

For a tradie who picks **one of their trades** and **one of their postcodes** (or a city, state, or Australia):

1. **Money:** how much money flowed in this area for this trade, and how much did I earn?
2. **Jobs:** how many jobs were posted here for this trade, and how many did I quote on and win?
3. **Rank:** where do I rank here, by money or by jobs?
4. **Price gap:** by what margin did I lose jobs? If I'd been X% cheaper, how many more jobs would I have won, and worth how much?
5. **Missed value:** what would I have earned if I'd won every job I quoted on?
6. **Trades to learn:** which other trades do well in my postcode?
7. **Where to expand:** which neighbouring postcodes do well for my trade?
8. **Big picture:** the same figures for city/region, state and Australia.

---

## 3. Data model changes

### 3.1 Monthly buckets on the existing rollups

`suburbTradeStats`, `suburbStats` and `tradeStats` keep `period = 'all'` and gain **`period = 'YYYY-MM'`** docs, written in the same `applyRollupDelta` call (one extra increment per doc).

- "Last 90 days" = the current month plus the previous 2 monthly docs. That's 3 reads, summed on the client.
- The key becomes the **postcode** explicitly (`pc-2026`) instead of `suburb-postcode`. Jobs already carry only a postcode, so in practice nothing changes except the prefix.
- **New counter: `noQuoteExpiredCount`.** It's incremented by `expireStaleRequests` when a job expires with zero quotes. This is the "unanswered demand" signal for *Trades to learn*.

### 3.2 `tradieAreaStats` — new, one doc per tradie × postcode × trade × month

Doc ID: `{tradieId}__pc-{postcode}__{tradeKey}__{YYYY-MM}`, plus an `__all` twin.

| Field | Updated by | Meaning |
|---|---|---|
| `unlocks` | `unlockServiceRequest` | jobs unlocked |
| `quotes` | `submitQuote` (−1 on `withdrawQuote`) | quotes sent |
| `wins`, `wonValue` | `acceptQuote` (winner) | jobs won and the accepted price |
| `earnedNet` | `completeServiceRequest` | money earned after commission |
| `losses` | `acceptQuote` (each losing quote) | jobs lost to another tradie |
| `lostQuotedValue` | `acceptQuote` | sum of my prices on lost jobs |
| `missedWinningValue` | `acceptQuote` | sum of the **winning** price on jobs I lost: "what I'd have earned" |
| `gap.lt5`, `gap.5to10`, `gap.10to20`, `gap.gt20` | `acceptQuote` | count of losses where my price was higher than the winner's by that % |
| `gap.cheaperButLost` | `acceptQuote` | losses where I was **cheaper**; price wasn't the reason |
| `gapPctSum`, `gapCount` | `acceptQuote` | for the average gap |
| `refunds` | `refundUnlocks` | unlock fees refunded |

**Why `acceptQuote` is the key event:** at that moment the winning price and every losing quote on the job are known (usually under 8 quotes). One transaction updates the winner and each loser. Writes per hire are about the number of quotes on the job, times the number of trades on it.

A job with several trades counts once under each of its trades, the same as `suburbTradeStats` today.

### 3.3 Region rollups: `regionStats` — new

Doc ID: `{level}-{key}__{tradeKey|_all}__{period}` where `level` ∈ `region` | `state` | `au`.

- **Built nightly, not per event.** A scheduled function sums the postcode docs that changed that day into their region, state and AU docs. Writing to AU or state docs on every event would hit Firestore's ~1 write/sec per-document limit as the marketplace grows.
- The postcode → region/state mapping is a static table shipped with Functions. Proposed source: the ABS postcode-to-region correspondence (Greater Capital City areas and SA4 regions).

### 3.4 Leaderboards: `leaderboards` — new, built nightly

Doc ID: `pc-{postcode}__{tradeKey}__{window}` where `window` ∈ `month` | `90d` | `all`.

```
{ totalTradies, byMoney: { [tradieId]: rank }, byJobs: { [tradieId]: rank },
  topMoney, medianMoney, topJobs, medianJobs, builtAt }
```

- Built by a nightly job from `tradieAreaStats` for the postcodes and trades that had activity in the window.
- A tradie's rank is then **one read**: "You're #3 of 14 electricians in 2026."
- Holds ranks and summary values only. No other tradie's name or earnings are shown to anyone.

### 3.5 Neighbouring postcodes

A static table `postcodeNeighbours` holds the postcodes within 10 km of each postcode's centre, precomputed from the centre points `app/utils/geo.ts` already uses. It ships with Functions; no Firestore reads.

---

## 4. Reports

All reports have a **trade picker** (the tradie's trades), an **area picker** (their postcodes, plus region / state / Australia) and the **window picker**.

| # | Report | Shows | Reads |
|---|---|---|---|
| R1 | **My standing** | Area money vs my earnings; area jobs vs my quotes and wins; win rate; rank (money / jobs) | 3 area docs + 3 own docs + 1 leaderboard |
| R2 | **Why I lose** | Lost-by groups (<5%, 5–10%, 10–20%, >20%, lost while cheaper); average gap; "About 8% cheaper would have won ~9 more jobs, worth ~$3,400"; missed value | 3 own docs |
| R3 | **Trades to learn** | Other trades in my postcode ranked by demand per active tradie, average job value, and unanswered jobs (`noQuoteExpiredCount`) | 1 query on `suburbTradeStats` for the postcode × 3 months |
| R4 | **Where to expand** | Neighbouring postcodes for my trade, ranked by money, demand vs competition and average job value | 1 batched get of neighbours' docs |
| R5 | **Big picture** | R1's area figures (no personal part) for region / state / Australia | 3 `regionStats` docs |
| R6 | **Trend** | Month-by-month line of area money and my earnings | up to 12 monthly docs (only on demand) |

**How "X% cheaper would have won N more" is worked out (R2):** add up the lost-by groups up to X. For example, at 10%: `gap.lt5 + gap.5to10` jobs, valued at their share of `missedWinningValue`. It's an honest estimate from the tradie's own losses, labelled "estimate", and never uses other tradies' individual prices.

---

## 5. Cost

- **Per event:** unlock or quote adds 2 increments (month + all); a hire adds about 2 × (number of quotes); completion adds 2.
- **Region, state and AU totals and leaderboards:** one nightly job. It reads only the postcode docs and tradie-area docs touched that day.
- **Per report view:** 3–8 small doc reads, cached on the client for the session.

---

## 6. Privacy and "not enough data"

| Figure | Shown only when |
|---|---|
| Area money, job counts, average job value | ≥ 5 jobs in the window |
| Average quote, competition level | ≥ 3 different tradies quoted in the window |
| Rank | ≥ 3 tradies in the leaderboard |
| Price-gap advice (R2) | ≥ 3 own losses in the window |

Below the threshold the card shows "Not enough data yet" and how much more is needed. Thresholds live in `appConfig` so they can be tuned without code changes.

---

## 7. Release order

1. **Data first (no UI change):**
   - monthly buckets and postcode keys on the existing rollups, plus `noQuoteExpiredCount`
   - `tradieAreaStats` writes in unlock, quote, accept, complete, refund
   - a one-off backfill from existing jobs and quotes: dry-run by default, emulator first
2. **R1 My standing** and **R2 Why I lose**, on postcode level only.
3. **Nightly job:** leaderboards (adds rank to R1) and region, state and AU totals (adds **R5**).
4. **R3 Trades to learn** and **R4 Where to expand.**
5. **R6 Trend.**

Each step ships behind a config flag and is tested with the step-by-step flow runner ([flow-runner.md](flow-runner.md)), which can show the numbers moving.

---

## 8. Open points

- Source and licence of the postcode → region/state table (ABS correspondence files are free to use; confirm attribution).
- Whether rating should later feed into rank (e.g. a "best rated" option).
