# Proof: the message box holds its pickers, and folded steps name their files

- **Verdict:** not proven: the behaviour claims are proven; the look awaits the owner's judgment, and no Android device, packaged app or real harness was run
- **Work:** working tree on 49397b7 (CHG-1066)
- **Agreement:** the owner's approval of the mockups and [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 3
- **Environment:** Linux cloud container, Electron under xvfb showing the Expo web server (`CI=1`, so restarted after each change), the fake harness with scripted demo data, window 1440 by 900 and phone widths emulated
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A turn's folded steps also say how many files it read and changed | plan | proven |
| C2 | An opened call reads as its kind, its target in the code face, and its time, without "Ran" | plan | proven |
| C3 | The file button, both pickers, dictation and send are inside one outlined message box | plan | proven |
| C4 | Nothing in the message box overlaps down to a 300px window | review finding | proven for the demo's labels |
| C5 | A Companion's follow-up box keeps one row | review finding | proven |
| C6 | A diff step is read aloud as it shows | review finding | proven |
| C7 | Files of actions that asked are counted, once across calls and actions | review finding | proven by test only |
| C8 | The look | owner's request | awaiting human judgment |

## Evidence

"Live" is [live-checks.py](2026-12-25-redesign-conversation/live-checks.py) on the running app. Pictures: [desktop](2026-12-25-redesign-conversation/desktop.jpg), [a 360px window](2026-12-25-redesign-conversation/phone.jpg).

### C1 to C6: live

- **Check:** `python3 documentation/verification/2026-12-25-redesign-conversation/live-checks.py`, with the app on `:9377`.
- **Result:** nine `PASS` lines: C1, C2, C6, C3, C4 at 400, 360, 344 and 300px, and C5.
- **Shown able to fail:**
  - Starting code (49397b7): `FAIL` for C1 (`4 steps 2s ⌄`), C2, C6 (the name begins "Ran ·"), C3 (the pickers are not in the box) and all of C4 (four controls where six are expected).
  - `controlStyles.ts` with `menuShrinks: {}`: `FAIL C4` at 360, 344 and 300px (the permission picker covers dictation and send).
  - `controls.tsx` with no one-row case: `FAIL C5` (the box is 82px high, send under the text).
- **Reproduced:** see Reproduction.

C4 does not fail on the starting code for an overlap, since its pickers stood under the box; the mutation is what shows the overlap check works.

### C7: actions counted

- **Check:** `node node_modules/vitest/vitest.mjs run apps/app/test/conversation/stepLabels.test.ts` (8 tests).
- **Result:** all pass.
- **Shown able to fail:** with actions skipped in `stepLabels.ts`, one test fails with `expected 'changed 1 file' to be 'read 1 file, changed 4 files'`.
- **Limit:** the demo data has no action that asked about a file, so no screen showed one.

### After the review on the pull request

- **Claims:** a long path named cut by its call and whole by its action counts once; a file named from the workspace and whole counts once; a command whose reason reads "Read a file" is not counted as a file.
- **Check:** `node node_modules/vitest/vitest.mjs run apps/app/test/conversation/stepLabels.test.ts` (10 tests) and the service's `test/work/activities.test.ts` under Electron's Node (5 tests): all pass.
- **Shown able to fail:** with the fixes taken out and the new tests kept, the three new tests fail.
- **Reproduced:** by the author only.

## Reproduction

A fresh-context agent reran the live checks and the unit test from this file.

- **Matched:** the nine `PASS` lines, the 8 unit tests, and one mutation (`menuShrinks: {}`), which failed C4 at 360, 344 and 300px with 400px passing.
- **Starting code:** the web server it was given still served the starting code, so its first run gave the same `FAIL` lines this file records for C1, C2, C6, C3 and C4. Restart the server after any change to the files (`CI=1` does not reload).
- **Not rerun:** the C5 and C7 mutations, and the regressions below.

## Regressions

- The whole suite with `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run`: 702 files and 5680 tests pass, 5 files and 64 tests skipped.
- `bun run typecheck` passes; the desktop build passes.
- `bun run check` reports six warnings (`radioKeys.ts` and dated audit pages, none in a file this work touches) and no error. The commit hook first refused an unsorted style key in `controlStyles.ts`; the keys were then sorted, which changes no behaviour.

## Not proven

- The look (C8).
- The quest header on a phone still draws its buttons over the title, as `phone.jpg` shows; the plan fixes it in batch 5.
- Android: the box's layout was not run on a device, where flex differs from the web.
- The errand-opening form with its "Start anyway" button in a narrow window: the demo data does not reach the warning that shows it.
- A real harness, a packaged app, and labels longer than the demo's ("Default permissions (Auto-accept edits)", a long model name): below about 400px a picker cuts its label.

## Reproduce

1. Start the app as [the recording guide](../readme/recording/README.md) describes, with the fake harness, an Outpost named "storefront" and its quest "Fix checkout rounding".
2. Run the two commands above.

## New files

`documentation/verification/2026-12-25-redesign-conversation.md` and its folder (`live-checks.py`, `desktop.jpg`, `phone.jpg`).
