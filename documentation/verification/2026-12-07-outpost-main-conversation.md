# Verification of Batch 3: Outpost as main conversation

Batch 3 of the `0.3.1-Experimental` Realm interface revision (`iterate/realm-channel`, branched from `iterate/realm-sidebar` at `7cee4e04`, up to `881db885`; tasks `28` to `43`, approved in `CHG-0979`).

## Commands run

Ran on `iterate/realm-channel` at `881db885`:

- `bun run typecheck` — exited 0 across all 7 workspaces (`@outlore/contracts`, `@outlore/channel`, `@outlore/relay`, `@outlore/controller`, `@outlore/service`, `app`, `desktop`).
- `bunx biome check .` — exited 0 across 1,985 files (6 warnings and 1 info, all pre-existing in untouched files).
- `bun run test` — exited 0: **598 passed, 4 skipped (602 test files); 5,027 passed, 31 skipped (5,058 tests)** in 146.43 s.

## What ran against a real harness vs a stand-in

- **Real harness (Claude Code `2.1.330`)**:
  - Task 39 probe (`d796bebb`, [2026-12-07-claude-background-tasks.md](2026-12-07-claude-background-tasks.md)): ran `/Users/dyrits/.local/bin/claude` in stream-json mode in a throwaway folder with `sleep 6 && echo done` (`run_in_background: true`). Verified the exact `background_tasks_changed`, `task_started` (`tool_use_id` -> `Bash` `input.command`), `task_updated`, `task_notification`, and empty `background_tasks_changed` sequence, and confirmed no structured running `output` / `output_file` field exists before completion.
- **Stand-in Claude Code (`stand-in-claude.mjs`)**:
  - `packages/service/test/work/backgroundWork.test.ts` (3 tests) and `packages/service/test/harness/claudeSteering.test.ts` (8 tests): verified `Waiting` while a background command runs, `ReadMission.background` carrying the linked `command` and `output: null`, channel quest answers held until the background wake turn settles, `Background work was abandoned.` with no channel post on idle process close or harness change, and overlapping wake/prompt turns.
- **Fake harness and unit tests**:
  - **Requests & quest answers (3a)**: `packages/service/test/core/questAnswersMigration.test.ts`, `packages/service/test/work/questRequests.test.ts`, `packages/service/test/work/questAnswers.test.ts`, `packages/service/test/work/channelRequests.test.ts`, `apps/app/test/conversation/questAnswerHeader.test.ts`, `apps/app/test/conversation/channelRequests.test.ts`.
  - **Forwarding (3b)**: `packages/service/test/work/forwarding.test.ts`, `packages/service/test/work/threadKind.test.ts`, `packages/service/test/work/threadTools.test.ts`, `apps/app/test/conversation/forwardMarks.test.ts`.
  - **Read-only errands & redirected choices (3c)**: `packages/service/test/work/errandQuestions.test.ts`, `packages/service/test/harness/instructions.test.ts`, `apps/app/test/conversation/errandReadOnly.test.ts`.
  - **Automatic replies UI (3d)**: `apps/app/test/conversation/backgroundLine.test.ts`.

## Not run (for the owner on the live development app)

Run on throwaway data with `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev` (never against `Outlore Dev`):

1. **Ask in an Outpost and wait there**: send a request in an Outpost channel that starts or messages a quest; verify the quest's settled reply appears in the channel with its clickable quest header (and follow-up link when applicable), and that switching off "Post answers in Outpost" in the quest's menu stops further posts.
2. **Approve from the Outpost**: trigger an action approval, choice question, or off-topic suggestion from a quest in that Outpost; verify the request card appears chronologically in the Outpost channel (`The quest says`, `Exactly`, reach) and can be answered there.
3. **Forward**: send a message in an Outpost channel that clearly matches one quest (forwarded directly with `Forwarded to <quest>` / `Forwarded from <Outpost>`) and one that matches 2–3 quests (shows the forward choice card with `Keep it here`).
4. **Follow an errand**: open an errand in a wide window; verify it has no composer (read-only), keeps Stop / empty-errand Delete, routes Comment selections to its parent quest, and redirects errand multiple-choice questions to its parent quest.
5. **A long command**: in a real Claude Code quest, run a background command (e.g. `sleep 20 && echo done`); verify the quest reads `Waiting`, shows `1 automatic reply` above its composer with the command text when expanded, holds its channel answer until the wake turn completes, and returns to `Resting` afterwards.
