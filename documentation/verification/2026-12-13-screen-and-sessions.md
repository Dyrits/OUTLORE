# Proof: one screen kind, and terminal and host link sequencing with seams (architecture batch 7)

The kind of screen is decided in `foundation/screenKind.ts`, a shell's sequencing lives in `terminal/terminalSession.ts` and the host links' in `foundation/hostSession.ts`, each with its client or emulator handed in.

- **Date:** 2026-12-13
- **Starting commit:** `47c47fbb` (batch 6's merge, pull request 44)
- **End state:** the commit that last changes this record
- **Agreement:** CHG-1013, CHG-1014; candidates 9 and 14 of the [architecture audit](../architecture-audit/architecture-audit-2026-12-09-1619.html); plus CodeRabbit's two comments on pull request 44
- **Environment:** macOS (Darwin 25.6.0), the app's tests with fake shells, emulators, and hosts
- **Overall verdict:** proven by tests. The live app was not run on any screen.

## Claims

Each claim is shown able to fail by a mutation of the end state; the count is the number of the 2,204 app tests (2,200 active, 4 skipped) that then fail.

| | Claim | Mutation | Failing | Verdict |
| --- | --- | --- | --- | --- |
| C1 | The phone is told apart by its platform, although it has a `window` | `phone-screen` | 4 | proven |
| C2 | No terminal is offered where none can be drawn | `phone-terminal` | 3 | proven |
| C3 | A browser and the phone use a paired host only | `paired-only` | 1 | proven |
| C4 | `useTerminal` offers no terminal on the phone even when `window` is defined and remote terminals are allowed | `use-terminal-phone` | 1 | proven |
| C5 | `terminalShellOf` delivers only frames matching its scoped fence key | `terminal-fence` | 1 | proven |
| C6 | Input waits until the shell can take it | `early-input` | 1 | proven |
| C7 | Output the shell's snapshot already holds is not drawn again | `replay` | 1 | proven |
| C8 | An exited shell is restarted once for a waiting command | `restart-once` | 1 | proven |
| C9 | An exit is told once | `exit-once` | 1 | proven |
| C10 | The size asked for stays within the host's limits | `size` | 1 | proven |
| C11 | A detached shell is let go of | `detach` | 2 | proven |
| C12 | A restart `close()` finishing after detach triggers no new shell | `detach-restart` | 1 | proven |
| C13 | A link that opens after it was given up is closed | `late-link` | 1 | proven |
| C14 | A refusal of a link no longer wanted is not shown | `stale-refusal` | 1 | proven |
| C15 | The host directory's listeners are let go of | `directory` | 1 | proven |
| C16 | Stale or post-stop host-directory reads are ignored | `directory-stale` | 1 | proven |
| C17 | A link's state is told at once | `link-state` | 1 | proven |
| C18 | The phone opens no `intent:` link | `link-scheme` | 2 | proven |
| C19 | A second quest start is answered only with the one on its way | `dropped-start` | 2 | proven |

## Evidence

[`reproduce.sh`](2026-12-13-screen-and-sessions/reproduce.sh) runs every check; [`mutate.py`](2026-12-13-screen-and-sessions/mutate.py) holds all 19 mutations.

- **The phone's terminal (C1, C2, C4):** `useTerminal` previously took a missing `window` to mean the phone. React Native defines `window` (`react-native/Libraries/Core/setUpGlobals.js`), so with the host's switch for paired devices on, the phone was offered a terminal whose native panel draws nothing. `useTerminal.test.ts` mounts `useTerminal` with `Platform.OS = "android"`, `window` defined, and `shouldAllowRemoteTerminals: true` and verifies `onBang` and `run` are `null`. Found by reading and verified by tests; not seen on a physical device.
- **Sessions and folder ring (C5–C17):** `terminalPanel.web.tsx` is 81 lines (from 258), `terminalSession.ts` is 216 lines with contracts in `terminalSessionTypes.ts` (62 lines), `hostSession.ts` is 101 lines, and `useHostConnection.ts` is 211 lines (from 246). `reproduce.sh` confirms `0` imports from `phone/` remain in `apps/app/src/foundation/`.
- **Reviews:** Independent Standards and Specifications reviews checked the full diff against `47c47fbb`. All 18 Standards findings (`STD-01`–`STD-18`), 3 post-refactor test-hygiene findings (`REG-01`–`REG-03`), and 3 actionable Specifications findings (`SPEC-01`–`SPEC-03`) were fixed and verified with no regressions (including the `useStartAndOpenQuest` synchronous-throw cleanup order, `followHostDirectory` stale-read/stop guards, `terminalSession` detach-during-restart guard, `useTerminal` call-site test, and `terminalShell` fence-isolation test).
- **Also here (PR #44 review comments):** A dropped quest start now waits on the in-flight promise (`C19`), and batch 6's `documentation/verification/2026-12-11-view-memory/reproduce.sh` stops when typecheck or Biome fails.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | 5,417 passed (batch 6 record) | 664 files passed, 4 skipped; 5,457 tests passed, 28 skipped |
| Types | `bun run typecheck` | no errors | no errors |
| Lint | `bunx biome check .` | 6 warnings, 1 info | 6 warnings, 1 info |
| Folder ring | `grep -rnE 'from ["'\''](\.\./)+phone(/\|["'\''])' apps/app/src/foundation \| wc -l` | 1 | 0 |

## Not proven

- **Live surfaces (awaiting human judgment):** Nothing was run in the live desktop window, a browser, or an Android APK — real xterm rendering/focus/resize/theme restyling, host switching/reconnection, confirming `!` and Run are absent on Android and `InlineTerminal` renders its fallback notice, confirming `usePhoneUse` serves `phone_*` calls after moving to `App.tsx`, and interactive double-click New Quest.
- **Unwired UI integration:** `inlineTerminal.tsx` calling `hasTerminalSurface(readScreenKind())`, `terminalPanel.web.tsx` wiring xterm (`xtermSurface.ts`), `useHostConnection.ts` wiring `hostSession.ts`, and `App.tsx` wiring `usePhoneUse` are verified by typecheck and review rather than mounted component tests.
- **Candidate 9 met in part:** `isMobileApp` in `foundation/browser/page.ts` is still evaluated at module import time for its 5 remaining callers (`settings.tsx`, `crestPill.tsx`, `usePairingLinks.ts`, `useHostWatch.ts`, `page.ts`), `liveNeedsOwnerPhone.test.ts` still mocks `isMobileApp`, and ~25+ inline `Platform.OS`, `typeof window`, and `window.outlore` checks remain outside the migrated call sites.
- **Candidate 14 met in part:** `useHostConnection.ts` (211 lines) still holds host selection, pairing, removal, and retry orchestration inline without a hook test; `foundation/hostTransports.ts`, `useNewOutpostForm`, and `useAttachments` remain untested.

## Reproduce

From the repository root:

```sh
git worktree add --detach .worktrees/batch-7-proof HEAD
cd .worktrees/batch-7-proof
sh .agents/worktree-setup.sh
sh documentation/verification/2026-12-13-screen-and-sessions/reproduce.sh
```

## Reproduction

Run on 2026-12-13 with `reproduce.sh` in a fresh throwaway worktree of the end state, and independently reproduced on 2026-12-13 by a fresh-context subagent reading only this record: both runs exited 0 with identical figures (0 type errors, 6 warnings / 1 info in Biome, 664 files / 5,457 tests passed / 28 skipped, 0 `foundation/` → `phone/` imports, and all 19 mutations caught with identical failure counts).

## New files

`mutate.py` and `reproduce.sh` beside this record; the tests (`screenKind.test.ts`, `hostSession.test.ts`, `terminalSession.test.ts`, `terminalShell.test.ts`, `useTerminal.test.ts`, `phoneApps.test.ts`, `phoneArguments.test.ts`, `test/fixtures/async.ts`, `test/fixtures/fakeTerminal.ts`) and `terminalSessionTypes.ts` are committed with the work.
