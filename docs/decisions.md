# Decision log

Product and design decisions, newest first. Each entry says what was decided, why, and what's still open. Build work lives in [backlog.md](backlog.md); architecture decisions live in `.kiro/steering/architecture-decisions.md`.

Status: **Decided** · **Open** (needs an answer) · **Replaced** (by a later entry)

---

## 2026-12-28 · New jobs feed for tradies

**Status:** Decided (direction). Two points open.

**Idea:** a full-screen, one-job-at-a-time feed:
- **Up/down** moves to the next or previous job.
- **Left/right** inside a job goes photos → details → map (suburb and distance) → customer rating.
- **On top of the post:** title, trade, suburb and distance at the top; budget, time since posting and an urgency badge at the top right; a 2-line description at the bottom.
- **Down the right edge:** Quote (main action), Save, Message, Share, Not for me (with undo).

**Decided:**
- **The feed is for new jobs:** a phone-first way to sort today's new matching jobs. The dashboard shows "N new jobs for you", which opens the feed; it ends with "You're all caught up".
- **Explorer stays a list (grid on desktop)** for filtered browsing, where tradies compare jobs side by side. Filtered results get a **"View as cards"** button that opens the same feed component with those jobs.
- **Quote means "Unlock & quote · $0.50"**, because quoting requires an unlock.
- **The map shows the suburb or postcode area and the distance only**, never the address.
- **Share sends only the public teaser.**
- **"Not for me" is stored per tradie**, so skipped jobs don't come back. It can later feed reports, e.g. "you skipped 12 painting jobs".

**Why:** tradies get a handful to a few dozen new matching jobs a day, and the question for each is a quick yes or no. One-at-a-time suits that. Filtered browsing is about comparing jobs (distance, budget, urgency), which needs many on screen, and a full-screen feed wastes desktop space (see the design rules in the backlog).

**Open:**
1. **Photos before unlock?** Today an unlocked job's card shows trade, postcode, distance, urgency, posting time and the first 50 characters of the description. No photos, full details or customer rating. Photos are the strongest hook, but they can show a house or a street. Options: show all photos; show the first photo only; show photos blurred until unlock; keep them hidden.
2. **The Message button.** Chat opens only when a quote is sent, which protects customers from cold messages. Options: drop the button; or make it "Ask a question", available after unlocking.

**Depends on:** making postcodes global (backlog), for "suburb and distance" outside Australia.
