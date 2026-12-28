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

- [ ] **Dashboard redesign** — follow the design rules above.
- [ ] **First sign-in question screen** — one short screen after a customer's first sign-in: first name (required) and home postcode (pre-fills their jobs, can be changed per job). Nothing more.

## Tradie

- [ ] **Onboarding: date picker** opens at full width.
- [ ] **Onboarding: wider areas** — let tradies pick whole regions (all of Sydney, Western Sydney, North Sydney, etc.) instead of postcodes one by one. Same idea for other countries.
- [ ] **Onboarding: last step** — why are so many options selected by default?
- [ ] **Dashboard redesign** — follow the design rules above.
- [ ] **My jobs: "Completed Jobs" tab also holds jobs still in progress.** A job the tradie has just won (not finished) is listed under "Completed Jobs". Needs its own "Won / In progress" place. _(found by F3)_
- [ ] **My jobs: contact details behind an extra click.** After being hired, the tradie must press "Show contact details" to see the address and phone. Show them straight away (fewer clicks). _(found by F3)_

## Product questions

- [ ] **Refund after withdrawing.** If a tradie withdraws their own quote and the customer later cancels the job, the tradie still gets the $0.50 unlock fee back. Intended? _(found by F5)_

## Admin

_(nothing yet)_

## Testing / flow runner

- [ ] F6 (reports) waits for reporting v2.
- [ ] Extend the flows to the iOS and Android emulators.

---

## Carried over from earlier work (not yet decided)

- [ ] 59 older TypeScript errors (mostly style font weights typed as plain strings) in onboarding screens and shared UI components.
- [ ] Playwright tests T2/T3 skip themselves: point them at the new unlock test ID (`btn-unlock-<jobId>`, added for the flows).
- [ ] 68 old Firestore indexes still deployed in production (left in place when the new ones were deployed).
- [ ] Payments are not live in production (`PAYMENTS_LIVE=false`), so wallet top-ups are dev credits.
- [ ] Unused `nativewind` / `tailwind` packages still in `package.json`.
- [ ] Other projects' Storage emulators share macOS's temp folder (`$TMPDIR/firebase/storage`) and can wipe each other's files. TradieConnect now uses its own (`.emulator-tmp/`); do the same in buildon, educator, tripsNtrucks, olx-clone.
- [ ] Ports: olx-clone still uses Firebase's default helper ports, and the copies (`TradieConnect-sdk58`, `educator-native`) share their original's ports. See `../PORTS.md`.
