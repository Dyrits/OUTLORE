# Proof: the lore screens send an owner's action once

- **Verdict:** proven
- **Work:** working tree on f1487f1 (`iterate/ritual-kind`)
- **Agreement:** candidate 9 of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html), lore first
- **Environment:** Linux, Node 22, the repository's `node_modules`; a web export driven by Chromium (Playwright) against a throwaway service on the fake harness, on empty data for each run
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | Pin, Restore and Delete on a lore entry are sent once when pressed twice before the answer | review, diff | proven |
| C2 | A change or proposal is decided once; a second press of either button sends nothing | diff | proven |
| C3 | Undo is sent once | review, diff | proven |
| C4 | A journal entry and a briefing rewrite are each sent once | review, diff | proven |
| C5 | A refusal is shown; an edit or a rewrite stays open when refused and closes when saved; Cancel forgets a rewrite's refusal (a lore entry's stays shown) | existing behavior | proven |
| C6 | What is typed while a journal entry is on its way stays in the box | diff | proven |
| C7 | New lore is sent once, and a confirmed save is forgotten even when its form has closed by then | existing behavior | proven |

## Evidence

### C1, C3, C4 in the running app

- **Check:** [`lore.js`](2026-12-22-lore-owner-actions/lore.js.txt) saves one lore entry, then clicks Pin, the History screen's first Undo and Delete twice in one task, and presses Enter twice in the journal's new-entry box. It counts the frames the page sends.
- **Shown able to fail:** before and after. The starting commit's export sends two of each request, History shows "This change was already undone.", and the journal holds the entry twice ([screenshot](2026-12-22-lore-owner-actions/journal-before.png)).
- **Result:**

| Press twice | Starting commit | End state |
| --- | --- | --- |
| Pin | 2 `PinIntel` | 1 |
| Undo | 2 `UndoIntelChange` | 1 |
| Delete | 2 `DeleteIntel` | 1 |
| Enter in the journal | 2 `AddJournalEntry`, 2 entries stored | 1, 1 ([screenshot](2026-12-22-lore-owner-actions/journal-after.png)) |

- **Reproduced:** by the same agent, on fresh data: same readings on the end state.

### C1 to C7 at the screens' interface

- **Check:** `node node_modules/vitest/vitest.mjs run apps/app/test/lore/loreActions.test.ts`, which mounts each screen against a host that holds every write until the test answers it.
- **Shown able to fail:** on the starting commit 8 of 10 tests fail. The two that pass there (Cancel forgets the refusal; a save is forgotten after its form closed) guard behavior that already held, so each was broken on purpose in a separate worktree:

| Mutant | Result |
| --- | --- |
| The row's, the decision's, the undo's, the briefing's or the new entry's action accepts a second run while one is on its way (one mutant each) | caught |
| An edit, or a briefing rewrite, closes even when refused | caught |
| Cancel keeps the refusal | caught |
| An added entry empties the box whatever is typed | caught |
| The confirmed save is forgotten only while the form is open | caught |
| New lore: its action accepts a second run, or its button stays enabled while saving (one mutant each) | survived |
| New lore: both of those at once | caught |

The two survivors are expected: that form is guarded twice (the disabled button, as before, and now the action), so removing one leaves the other.

- **Result:** 10 passed on the end state.
- **Reproduced:** by the same agent: 10 passed again.

## Correction after review

CodeRabbit found three answers that acted on work started after them; a lore entry's edit box had the same fault as the briefing's. Each now acts only on what it was sent for, and both rewrite boxes take no typing while their save is on the way.

| # | Claim | Verdict |
| --- | --- | --- |
| C8 | An answer to a save does not close a lore edit or a briefing rewrite cancelled and opened again since | proven |
| C9 | A lore edit and a briefing rewrite take no typing while their save is on the way | proven |
| C10 | An entry retyped to the same words while the first is on its way stays in the box | proven |
| C11 | A confirmed save of new lore keeps the marker of a later save sent from a reopened form | proven |

- **Check:** the five tests added to `loreActions.test.ts`.
- **Shown able to fail:** before and after. In a separate worktree of the commit this correction starts from, with the new tests and fixture, the five fail and the ten earlier ones pass.
- **Also broken on purpose:** dropping either "same draft" comparison, or the lore row's lock, fails the matching test.
- **Reproduced:** by the same agent from a clean shell: 15 passed.
- **Not driven in the running app:** these five, which need an answer held back.
- **Result:** 15 passed on the end state. App tests, typecheck and lint: as in the table below, with 298 files, 2319 passed, 4 skipped for the app tests.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app` | not run | 298 files, 2314 passed, 4 skipped |
| Desktop tests | `node node_modules/vitest/vitest.mjs run apps/desktop` | not run | 25 files, 182 passed, 3 skipped |
| Typecheck | `bunx tsc --noEmit` in `apps/app`, `bunx tsc -p apps/desktop` | not run | pass |
| Lint | `npx biome check` | not run | 6 warnings and 1 info, in files this work does not change |

The service and shared packages are unchanged.

## Not proven

None of the claims. Not driven in the running app: Restore, Approve and Decline, the briefing's Save and the new-lore form, which the tests cover. Not run: the Electron window, a phone device, and a live model.

## Reproduce

Build the throwaway service as in [the channel-read proof](2026-12-22-channel-read.md#reproduce), then:

```sh
cp documentation/verification/2026-12-22-lore-owner-actions/lore.js.txt /tmp/drive/lore.js
(cd apps/app && CI=1 bunx expo export --platform web --clear --output-dir /tmp/web)
# Start the service on empty data before each run.
node /tmp/drive/lore.js /tmp/web after
node node_modules/vitest/vitest.mjs run apps/app/test/lore/loreActions.test.ts
```

## New files

`apps/app/test/lore/loreActions.test.ts`, `apps/app/test/fixtures/loreHost.ts`, and the script and screenshots beside this proof.
