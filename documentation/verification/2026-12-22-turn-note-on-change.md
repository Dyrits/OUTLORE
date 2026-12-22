# Proof: a Claude Code session is given lore and the journal again only when they changed

- **Verdict:** not proven overall: what the harness is sent is tested; no live model ran, so recall and the tokens saved are not measured.
- **Work:** the commit that adds this record, on `iterate/turn-note-on-change`
- **Agreement:** the backlog entry "Turn note only when changed" (cost audit, CHG-0058) and CHG-1044 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md)
- **Environment:** Linux cloud container; the composed service with the scripted fake harness and the Claude Code stand-in
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A resumed Claude Code session is told lore and the journal are unchanged, and still gets its title | backlog entry | proven |
| C2 | A part that changed comes in full, while an unchanged one stays short | backlog entry | proven |
| C3 | After Claude Code compacts, the next turn gives both in full | diff | proven |
| C4 | After a turn that failed or was interrupted, both come in full | diff | proven |
| C5 | A new session, and a restarted service, get both in full | backlog entry | proven |
| C6 | A harness that does not report compacting gets both on every turn | diff | proven |
| C7 | The instructions no longer say every turn starts with them | diff | proven |
| C9 | A background wake, which sends no message, leaves the session holding only what it held before | review of PR 60 | proven |
| C10 | Chronicler's dashboard comes in full on every turn | review of PR 60, quest coordination | proven |
| C8 | A real model still recalls lore given turns earlier, and the context fills more slowly | backlog entry | unproven |

## Evidence

Checks: `packages/service/test/work/turnNote.test.ts`, 12 tests reading what the harness is sent. Before the change, its first test failed: the second turn repeated everything.

Each check was shown able to fail, in a separate worktree:

| Claim | Mutation | Tests failed |
| --- | --- | --- |
| C1 | every part given in full | 2 |
| C2 | a changed part still shortened; the journal compared with the lore | 1 each |
| C3 | the runner ignores a compaction; Claude Code's compaction unmarked | 2; 1 |
| C4 | what was given is not forgotten when a turn starts; an interrupted turn remembered | 3; 1 |
| C5 | the session not compared; the memory kept outside the service | 1 each |
| C6 | every harness trusted | 1 |

C9 and C10, added after the review of PR 60: both new checks failed before the fix (a change made before a wake was reported unchanged; the dashboard was shortened), and pass with it. A third check, that a wake keeps what was already held, passed before and after; with the wake forgetting everything it fails.

C7: `grep -c "Each of your turns starts with"` on `lore/loreContext.ts` and `work/journal.ts` finds one line in each at the starting commit and none now.

Tests of `lore/` and `questMoves.test.ts` that read a later turn's note now read the note a session holding nothing would get.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | pass: 681 files, 5,559 tests, 64 skipped, before the last two tests were added; their file passes (9 tests) |
| typecheck | `bunx tsc --noEmit` in `apps/app` and `packages/service`, `bunx tsc -p .` in `apps/desktop` | pass |
| lint | `npx biome check` | pass: 6 warnings and 1 info, all there before |

After the review fixes (C9, C10): `vitest run packages/service/test/work packages/service/test/lore packages/service/test/harness` 228 files, 1,744 tests pass, 35 skipped; `bunx tsc --noEmit` in `packages/service` and `npx biome check` as above. The whole suite then: 680 files and 5,564 tests passed, 64 skipped, 1 failed: `harness/harnesses.test.ts`, "the owner refuses a scratch folder linked to the whole disk". It passed when run alone, and needs retries without these fixes too (1 of 3 runs on the commit before them), so it was already unstable. Its sibling "a folder outside the scratch root" failed once in the commit hook (two process starts where one is expected) and passed with its whole file, 24 tests, run alone.

**Reproduced:** by the author, the new test file, `lore/`, and the related `work/` and `harness/` files again from a cleared environment (`env -i`), and the mutations a second time; no subagent was used.

## Not proven

- C8: needs a signed-in Claude Code session over several turns, which this environment does not have.
- A compaction that Claude Code runs while no turn is open would be reported to the next turn, whose note is already written: that one turn would have the short note. Not observed.

## New files

`packages/service/test/work/turnNote.test.ts`, committed with the work.
