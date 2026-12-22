# Proof: settings and editor actions are sent once

- **Verdict:** proven
- **Work:** working tree on ffd50f1 (`iterate/conversation-owner-actions`)
- **Agreement:** candidate 9 of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html), the settings and editor actions that nothing guarded
- **Environment:** Linux, Node 22, the repository's `node_modules`; a web export driven by Chromium (Playwright) against a throwaway service on the fake harness, on empty data for each run
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | Adding an account and adding a credit are each sent once when pressed twice | review, diff | proven |
| C2 | Renaming an account, the computer or a Realm, a budget stop's answers, saving a budget, removing a permission, pairing, disconnecting a device, opening a folder, returning to the shared relay and deploying a relay are each sent once | review, diff | proven |
| C3 | What follows an accepted action still happens: fields close or empty, the raised limits show, the new computer name is announced, the relay form closes; a refusal is shown | existing behavior | proven |
| C4 | The remote access switches send every flip, and a flip drops a button's refusal | existing behavior | proven |

## Evidence

### C1 in the running app

- **Check:** [`settings.js`](2026-12-22-settings-owner-actions/settings.js.txt) clicks "Add account" and "Add credit" twice in one task each, counts the frames the page sends, and reads the accounts and budgets back from the service.
- **Shown able to fail:** before and after.
- **Result:**

| Press twice | Starting commit | End state |
| --- | --- | --- |
| Add account "Work" | 2 `AddAccount`, 2 accounts named Work | 1, 1 |
| Add a $5 credit to $10 | 2 `AddCredit`, $20 | 1, $15 |

No page errors on either build.

- **Reproduced:** by the same agent, on fresh data: same readings on the end state.

### C1 to C4 at the screens' interface

- **Check:** `node node_modules/vitest/vitest.mjs run apps/app/test/settings/settingsActions.test.ts apps/app/test/settings/settingsAfterSave.test.ts`
- **Shown able to fail:** the 11 send-once tests all fail on the starting commit (with `AddAccount` imported from its old file). The follow-ups and switches, which held before, were each broken on purpose in a separate worktree of the end state, and so was each guard; every mutant was caught:

| Mutant | Result |
| --- | --- |
| Each owner action accepts a second run while one is on its way (11 mutants; the relay deploy loses its disabled button too) | caught |
| A switch drops the second flip, or keeps a button's refusal | caught |
| The add-account field stays open, the credit or folder box keeps its text, the budget fields keep the old limits, the computer rename is not announced, the relay form stays open | caught |

- **Result:** 16 passed on the end state.
- **Reproduced:** by the same agent, in the full app run.

## Correction after review

CodeRabbit found that the two remote access switches shared one "newest answer" count, so flipping one hid a refusal still on its way for the other. Each switch now has its own.

| # | Claim | Verdict |
| --- | --- | --- |
| C5 | A switch's refusal is shown although the other switch was flipped before it arrived | proven |
| C6 | Each switch still sends every flip, although one of its own is on its way | proven |

- **Check:** the four tests added to `settingsActions.test.ts`.
- **Shown able to fail:** C5, before and after: both orders fail on the commit this correction starts from. C6, broken on purpose in a separate worktree: with either switch dropping a second run, its test fails. A flip that keeps a button's refusal fails the existing test in `settingsAfterSave.test.ts`.
- **Result:** 20 passed for that file and `settingsAfterSave.test.ts`; app typecheck passes; lint as below.
- **Reproduced:** by the same agent from a clean shell.
- **Not driven in the running app:** these two, which need an answer held back.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app` | not run | 301 files, 2340 passed, 4 skipped |
| Desktop tests | `node node_modules/vitest/vitest.mjs run apps/desktop` | not run | 25 files, 182 passed, 3 skipped |
| Typecheck | `bunx tsc --noEmit` in `apps/app`, `bunx tsc -p apps/desktop` | not run | pass |
| Lint | `npx biome check` | not run | 6 warnings and 1 info, in files this work does not change |

The service and shared packages are unchanged.

## Not proven

None of the claims. Only C1 was driven in the running app. Not run: the Electron window, a phone device, and a live model or account.

## Reproduce

Build the throwaway service as in [the channel-read proof](2026-12-22-channel-read.md#reproduce), then:

```sh
cp documentation/verification/2026-12-22-settings-owner-actions/settings.js.txt /tmp/drive/settings.js
(cd apps/app && CI=1 bunx expo export --platform web --clear --output-dir /tmp/web)
# Start the service on empty data before each run.
node /tmp/drive/settings.js /tmp/web after
node node_modules/vitest/vitest.mjs run apps/app/test/settings
```

## New files

`apps/app/test/settings/settingsActions.test.ts`, `apps/app/test/settings/settingsAfterSave.test.ts`, `apps/app/test/fixtures/settingsReads.ts`, and the script beside this proof.
