# Proof: one screen kind, and terminal and host link sequencing with seams (architecture batch 7)

The kind of screen is decided in `foundation/screenKind.ts`, a shell's sequencing lives in `terminal/terminalSession.ts` and the host links' in `foundation/hostSession.ts`, each with its client or emulator handed in.

- **Date:** 2026-12-13
- **Starting commit:** `47c47fbb` (batch 6's merge, pull request 44); the work was first built on batch 6's tip and rebased
- **End state:** the commit that last changes this record
- **Agreement:** CHG-1013, CHG-1014; candidates 9 and 14 of the [architecture audit](../architecture-audit/architecture-audit-2026-12-09-1619.html)
- **Environment:** macOS (Darwin 25.6.0), the app's tests with fake shells, emulators and hosts
- **Overall verdict:** proven by tests. The live app was not run, on any screen.

## Claims

Each claim is shown able to fail by a mutation of the end state; the count is the number of the 2,190 app tests that then fail.

| | Claim | Mutation | Failing | Verdict |
| --- | --- | --- | --- | --- |
| C1 | The phone is told apart by its platform, although it has a `window` | `phone-screen` | 3 | proven |
| C2 | No terminal is offered where none can be drawn | `phone-terminal` | 2 | proven |
| C3 | A browser and the phone use a paired host only | `paired-only` | 1 | proven |
| C4 | Input waits until the shell can take it | `early-input` | 1 | proven |
| C5 | Output the shell's snapshot already holds is not drawn again | `replay` | 1 | proven |
| C6 | An exited shell is restarted once for a waiting command | `restart-once` | 1 | proven |
| C7 | An exit is told once | `exit-once` | 1 | proven |
| C8 | The size asked for stays within the host's limits | `size` | 1 | proven |
| C9 | A detached shell is let go of | `detach` | 2 | proven |
| C10 | A link that opens after it was given up is closed | `late-link` | 1 | proven |
| C11 | A refusal of a link no longer wanted is not shown | `stale-refusal` | 1 | proven |
| C12 | The host list's listeners are let go of | `directory` | 1 | proven |
| C13 | A link's state is told at once | `link-state` | 1 | proven |
| C14 | The phone opens no `intent:` link | `link-scheme` | 2 | proven |
| C15 | A second start is answered only with the one on its way | `dropped-start` | 1 | proven |

## Evidence

[`reproduce.sh`](2026-12-13-screen-and-sessions/reproduce.sh) runs every check; [`mutate.py`](2026-12-13-screen-and-sessions/mutate.py) holds the mutations.

- **The phone's terminal (C1, C2):** `useTerminal` took a missing `window` to mean the phone. React Native defines `window` (`react-native/Libraries/Core/setUpGlobals.js`), so with the host's switch for paired devices on, the phone offered a shell whose panel draws nothing. Found by reading; not seen on a device.
- **The session:** `terminalPanel.web.tsx` is 81 lines, from 258; `useHostConnection.ts` 211, from 246. `foundation/` no longer imports `phone/`.
- **Review:** a fresh agent compared both moves against the old code (state kept across shells, cleanup order, error text, callbacks, double effects) and found no regression. Its standards and weak-test findings are fixed.
- **Also here:** CodeRabbit's two comments on pull request 44: a dropped quest start no longer reads as success, and batch 6's script stops when the type check or lint fails.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | 5,417 passed (batch 6 record) | 662 files passed, 4 skipped; 5,443 tests passed, 28 skipped |
| Types | `bun run typecheck` | no errors | no errors |
| Lint | `bunx biome check .` | 6 warnings, 1 info | 6 warnings, 1 info |

## Not proven

- Nothing was run in the live app, a browser or a phone.
- The wiring has no test: that `useTerminal` and `inlineTerminal` ask `screenKind()`, that the panel builds the session over xterm (`terminalShell.ts`, `xtermSurface.ts`), that the hook calls the link functions, and that `App.tsx` serves the phone's calls.
- Candidate 9 is met in part: the app's `window.outlore` reads of a single desktop feature and its `Platform.OS === "web"` styling stay where they are.
- Candidate 14 is met in part: `useNewOutpostForm` and `useAttachments` still have no tests.

## Reproduce

From the repository root:

```sh
git worktree add --detach .worktrees/batch-7-proof HEAD
cd .worktrees/batch-7-proof
sh .agents/worktree-setup.sh
sh documentation/verification/2026-12-13-screen-and-sessions/reproduce.sh
```

## Reproduction

Run on 2026-12-13 with `reproduce.sh` in a fresh worktree of the end state's code, which gave the figures above. The script was not rerun by a second agent.

## New files

`mutate.py` and `reproduce.sh` beside this record; the tests are committed with the work.
