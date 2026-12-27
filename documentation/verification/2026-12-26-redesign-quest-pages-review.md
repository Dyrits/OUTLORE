# Verification: the Ritual switch after the review of pull request 90 (CHG-1074)

Verdict: proven. Starting commit: `2b78cc1`.

Two findings of the pull request's review on the Ritual switch: the switch wrote back the Ritual as this window had last read it, and an Outpost row named its switch by a different read from the one it showed.

| # | Claim | Verdict |
| --- | --- | --- |
| C1 | Switching a Ritual keeps the fields saved elsewhere since the list was read, on the Outpost row, the Rituals tab and the Workshop's card, which share `setRitualOn` | proven |
| C2 | An Outpost row's switch is named by the value it shows | proven |

## Evidence

- `apps/app/test/shell/channelRituals.test.ts`: 11 tests pass. The two new ones failed before the change (`2 failed | 9 passed`).
- [The batch's mutations](2026-12-25-redesign-quest-pages/mutations.py), with one added for each claim, rerun in a scratch worktree: 44 caught. The script now counts a mutation as caught only when a test fails, not when the runner stops.
- C1 is observed on the Outpost row; the tab and the card were not driven. An edit that lands between the read and the write is still lost: that needs a switch request of its own in the service.

## Regressions

| Check | Command | Result |
| --- | --- | --- |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app/test` | 324 files, 2467 tests pass; 4 skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | baseline: 6 warnings, 1 info |

No second agent reproduced this record.
