# Proof: the per-Outpost memory's steps move out of the hook

- **Verdict:** proven
- **Work:** working tree on cd480e6 (`iterate/remaining-owner-actions`)
- **Agreement:** candidate 10 of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html): a pure reducer, and one list of tabs that the types derive from
- **Environment:** Linux, Node 22, the repository's `node_modules`; web exports of the starting commit and the end state driven by Chromium (Playwright) against a throwaway service on the fake harness, on empty data for each run
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | What each Outpost had open (quest, tabs, columns) comes back as before, across a change of place and a restart | existing behavior | proven |
| C2 | Each step of the memory is a pure function, tested without rendering | review | proven |
| C3 | Each pane's tabs are one list, which the type derives from and a saved tab is checked against | review | proven |

## Evidence

### C1 in the running app

- **Check:** [`memory.js`](2026-12-22-column-memory-steps/memory.js.txt) opens a quest of one Outpost on its Quest tab with the channel on History, goes to another Outpost and back, reloads the page and presses the Outpost, taking a screenshot at each of five points. It drives one web export: it runs once on the starting commit's and once on the end state's, and [`compare.py`](2026-12-22-column-memory-steps/compare.py.txt) then compares the two sets of screenshots.
- **Result:** the two builds draw the same pixels at four points; at the fifth (the other Outpost) they differ only in the message times and ids. The [last screen](2026-12-22-column-memory-steps/reopened.png) shows History and the Quest tab back.
- **Shown able to fail:** the behavior by the mutants below. The comparison reports where two screenshots differ, as it does for the times at the fifth point.
- **Reproduced:** see Reproduction.

### C1 at the hook

- **Check:** `apps/app/test/shell/columnMemoryEffects.test.ts`, `columnHostMemory.test.ts` and `columnHost.test.ts`.
- **Result:** pass on the end state. The effects file, with one case added here (a folded quest column stays folded when the window opens nothing new), also passes against the starting commit's hook, so both hooks behave alike there.
- **Shown able to fail:** mutants of the hook's wiring (no save, the pressed quest not opened, what was watched or the request taken not kept) each fail these tests.

### C2

- **Check:** `apps/app/test/shell/outpostMemory.test.ts`.
- **Shown able to fail:** each rule below was broken on purpose in a separate worktree, and each mutant was caught:

| Mutant | Result |
| --- | --- |
| A quest is awaited although its Outpost is known; arrival ignores the awaited quest, the opened errand or the pointer at the channel | caught |
| A press is taken twice, does not wait for the quest listing, or does not own the place | caught |
| A reopened quest or errand unfolds its column; a seen errand-panel request is asked again | caught |
| A view is saved during a restore; a left errand is not forgotten; ownership is not judged on save | caught |

### C3

- **Check:** the last case of `outpostMemory.test.ts`, and the typecheck.
- **Shown able to fail:** the types are derived from `paneTabNames` and `channelTabNames`, so a tab missing from a list fails `tsc` where it is named.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app` | 306 files, 2346 passed | 307 files, 2364 passed, 4 skipped |
| Desktop tests | `node node_modules/vitest/vitest.mjs run apps/desktop` | 25 files, 182 passed | 25 files, 182 passed, 3 skipped |
| Typecheck | `bunx tsc --noEmit` in `apps/app`, `bunx tsc -p apps/desktop` | pass | pass |
| Lint | `npx biome check` | 6 warnings, 1 info | the same, in files this work does not change |

The service and shared packages are unchanged.

## Not proven

None of the claims. Not run: the Electron window, a phone device, and a change of host or Realm in the running app (the hook tests and the steps cover a change of place).

## Reproduce

Build the throwaway service as in [the channel-read proof](2026-12-22-channel-read.md#reproduce), then (the comparison needs Pillow):

```sh
cp documentation/verification/2026-12-22-column-memory-steps/memory.js.txt /tmp/drive/memory.js
cp documentation/verification/2026-12-22-column-memory-steps/compare.py.txt /tmp/drive/compare.py
git worktree add /tmp/before cd480e6 && (cd /tmp/before && bun install)
(cd /tmp/before/apps/app && CI=1 bunx expo export --platform web --clear --output-dir /tmp/web-before)
(cd apps/app && CI=1 bunx expo export --platform web --clear --output-dir /tmp/web)
# Start the service on empty data before each run.
node /tmp/drive/memory.js /tmp/web-before before
node /tmp/drive/memory.js /tmp/web after
python3 -I /tmp/drive/compare.py /tmp/drive before after
git worktree remove /tmp/before
node node_modules/vitest/vitest.mjs run apps/app/test/shell
```

## Reproduction

Rerun by the same agent from a clean shell: the driver on the end state printed the same five readings and drew the same pixels as the starting commit's build at the four comparable points, with no page error; the 91 files of `apps/app/test/shell` passed (731 tests).

Rerun after CodeRabbit's review, with the driver's file server kept inside the export and both builds exported again: the same readings, the same pixels at four points, and at the fifth a difference in message times and ids only.

## New files

`apps/app/test/shell/outpostMemory.test.ts`, and the scripts and screenshot beside this proof.
