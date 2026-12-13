# Proof: shared Companion preset rules, dissolved RunnerPickers hub, and owner-action write seam (architecture batch 8)

Preset name normalization, tier display labels, and reserved/duplicate name validation now live in `@outlore/contracts` (`packages/contracts/src/companions.ts`) and are enforced on Realm updates (`packages/service/src/work/realms.ts`) while preserving legacy rows on unrelated edits. Ritual fallback limits read `maxBackups` from the same contract module, `newRunnerOf` in `apps/app/src/editors/presetChain.ts` unifies new-row selection across editors, and the shallow `RunnerPickers` hub is dissolved into explicit `RunnerFields`, `RunnerFullPanel`, `RunnerButton`, and `RunnerPanel` components. Owner-triggered writes gain a plain controller (`apps/app/src/foundation/ownerAction.ts`) and React hook (`apps/app/src/foundation/useOwnerAction.ts`), replacing `apps/app/src/foundation/acting.ts` and unifying six write callers (`useThreadConversation`, `useThreadPresets`, `useSentValue`, `useEnding`, `folderPicker`, `ritualForm`).

- **Date:** 2026-12-13
- **Starting commit:** `47c47fbb` (batch 6 merged to `main`)
- **End state:** the commit that last changes this record
- **Agreement:** CHG-1015, CHG-1016; candidates 8 and 12 of the [architecture audit](../architecture-audit/architecture-audit-2026-12-09-1619.html)
- **Environment:** macOS (Darwin 25.6.0), repository test suites across `@outlore/contracts`, `@outlore/service`, and `apps/app`
- **Overall verdict:** proven by tests. The live app was not run.

## Claims

Each claim is shown able to fail by a mutation of the end state. Failing counts are from the scoped test target run for each mutation (`packages/contracts`, `packages/service/test/work/realmPresetValidation.test.ts`, or the relevant `apps/app` test file).

| | Claim | Mutation | Failing | Verdict |
| --- | --- | --- | --- | --- |
| C1 | Reserved `Default` preset and tier labels are rejected case-insensitively | `preset-default` | 1 / 63 | proven |
| C2 | Duplicate custom preset names are rejected case-insensitively | `preset-duplicate` | 1 / 63 | proven |
| C3 | `tierLabelOf` returns a configured tier name before falling back to the tier's own name | `tier-label` | 1 / 63 | proven |
| C4 | Ritual fallback schema enforces `maxBackups` from `@outlore/contracts` | `ritual-max-backups` | 1 / 63 | proven |
| C5 | `updateRealm` refuses submitted presets that violate `companionPresetsErrorOf` | `realm-preset-validate` | 2 / 3 | proven |
| C6 | `updateRealm` skips preset validation on unrelated edits so legacy rows remain editable | `realm-preset-legacy` | 1 / 3 | proven |
| C7 | `newRunnerOf` skips all-signed-out harnesses when an installed harness has an active sign-in | `new-runner-signed-out` | 1 / 5 | proven |
| C8 | `newRunnerOf` prefers another usable harness when `preferredOtherThan` is given | `new-runner-fallback` | 1 / 5 | proven |
| C9 | `OpenThreadForm` renders real `CompanionPicker` state via `aria-expanded` without mocking `runnerPickers` | `open-thread-expanded` | 1 / 2 | proven |
| C10 | Single-flight `createOwnerAction` drops concurrent calls without invoking them | `owner-single-flight` | 1 / 9 | proven |
| C11 | Latest-wins `createOwnerAction` ignores stale completions from superseded calls | `owner-latest-stale` | 1 / 9 | proven |
| C12 | Latest-wins `createOwnerAction` stays pending until superseded in-flight calls settle | `owner-latest-pending` | 1 / 9 | proven |
| C13 | Disposed `createOwnerAction` skips subsequent `run` calls and returns `Ignored` | `owner-dispose` | 1 / 9 | proven |
| C14 | `useOwnerAction` disposes its controller on unmount so post-unmount calls return `Ignored` | `hook-post-unmount` | 1 / 3 | proven |
| C15 | `useSentValue` restores the host value when the latest save is refused | `sent-value-refusal` | 1 / 4 | proven |

## Evidence

[`reproduce.sh`](2026-12-13-companion-chain-and-writes/reproduce.sh) runs every check; [`mutate.py`](2026-12-13-companion-chain-and-writes/mutate.py) holds the 15 mutations.

- **Retired hubs:** `reproduce.sh` asserts that `apps/app/src/editors/runnerPickers.tsx` and `apps/app/src/foundation/acting.ts` no longer exist.
- **Reviews:** two fresh agents independently reviewed the full diff against the repository's standards and against the behavior agreement, then re-verified every refactor after all findings (`STD-01`–`STD-14` and `SPEC-01`–`SPEC-06`) were applied. Both reviewers confirmed zero remaining defects or regressions.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | 5,417 passed (batch 6 record) | 662 files passed, 4 skipped; 5,443 tests passed, 28 skipped |
| Types | `bun run typecheck` | no errors | no errors |
| Lint | `bunx biome check .` | 6 warnings, 1 info | 6 warnings, 1 info |

## Not proven

- Nothing was run in the live desktop or phone app, and no visual layout or pixel check was performed on the dissolved `RunnerControls` / `RunnerFields` surfaces, `FolderPicker`, or `RitualForm`.
- Candidate 8 is met in part: shared preset naming/validation, `maxBackups`, unified `newRunnerOf`, and dissolution of `RunnerPickers` are in place, while `CompanionPicker` and `CompanionBody` remain separate editor components (not collapsed into one file).
- Candidate 12 is met in part: `createOwnerAction` and `useOwnerAction` replace `acting.ts` and unify six write callers (`useThreadConversation`, `useThreadPresets`, `useSentValue`, `useEnding`, `folderPicker`, `ritualForm`), while other screen-local form writes elsewhere in `apps/app` keep their existing handlers for now.

## Reproduce

From the repository root:

```sh
git worktree add --detach .worktrees/batch-8-proof HEAD
cd .worktrees/batch-8-proof
sh .agents/worktree-setup.sh
sh documentation/verification/2026-12-13-companion-chain-and-writes/reproduce.sh
```

## Reproduction

Run on 2026-12-13 with `reproduce.sh` in a fresh worktree of the end state's code, which gave the figures above.

Independently rerun on 2026-12-13 by a fresh-context subagent from the proof record alone in the same clean worktree snapshot: identical figures across all checks and all 15 mutations, with zero discrepancies.

## New files

`mutate.py` and `reproduce.sh` beside this record; the new contract, service, and app tests are committed with the work.
