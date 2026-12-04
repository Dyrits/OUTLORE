# 33 · Approval and other request cards in the Outpost conversation

Status: **Proposed, awaiting the owner's approval.**
Batch 3a of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Tasks 09, 32.
Do not run at the same time as: 31, 36.

## Outcome

A request arising in a quest or errand appears in the Outpost conversation and in the quest with the same buttons; one answer settles both; a withdrawn one says so; no message text can create a card.

## Source

- Specification line 97.
- Blueprint Batch 3, **Request cards**, **Proofs**; Batch 1 **Keyboard**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/conversation/channelRequests.tsx` and `channelFeed.ts` (pure merge by time), with tests.
- Change `conversation/chroniclerChat.tsx` (the channel conversation).
- Reuse, never copy: `ui/questions.tsx` (`QuestionCard`, `QuestionLine`), `conversation/suggestions.tsx`, `ChatterNotices` in `conversation/threadActions.tsx`, `editors/budgetStop.tsx` (`BudgetStopCard`), the failure card used by `conversation/conversationFooter.tsx`.

## Decisions already taken

- Cards come only from `ReadChannelRequests`. Message text is never read as a card.
- The quest's `summary` shows as quoted words labelled `The quest says`; `details` in a monospace box labelled `Exactly`. The change is made in the shared card, so the quest shows the same.
- `reach` shows beside Always allow.
- Above each card: quest title (and errand); pressing it opens it.
- Placed by time; while an open one is out of view a button `<n> waiting` at the foot scrolls to the oldest. New requests are announced (live region). Buttons are off while the link is down.
- The narrow window and phone use the same component (unconfirmed default).

## Do not touch

- Approval service behaviour.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/conversation apps/app/test/ui`
- `bunx biome check apps/app/src`
- Tests: an answer in the channel answers the same question id the quest shows; a message copying a card's words renders no button.

On the live development app:

- On throwaway data make a quest ask to run a command: a card in both places; answer in the channel; stop a quest with a pending card: Withdrawn.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
