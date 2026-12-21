# Handoff: the assistant has no name

Supersedes: `2026-12-20-2330-island-frame-roles.md`
Workspace: Outlore repository, branch `iterate/chronicler-name` (from `main` at `6238f1d`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Each conversation has its own agent, so the agent needs no name: "Chronicler" leaves everything the owner and the agents read, and behaviour stays the same. Done when the owner has seen a channel on a running window and merged the branch.

## State

- Verified (run 2026-12-21): the app's wording, the agents' instructions, tool descriptions, refusals, the app guide, usage rows and the glossary no longer say Chronicler. Work commit "Drop the Chronicler name from what the owner and agents read (CHG-1037)" (`ca413cb`). Typecheck passes; the whole suite failed only on the old wording and the fixed files pass; the pre-commit hook passed.
- Verified: service tests run in the cloud with `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run`.
- Verified (read in the code): a channel dispatches to quests and gets a completed quest's answer back; a quest opens errands and gets their reports. A failed or interrupted quest or errand reports nothing upward (backlog).
- Assumed: that the screens read well. The [proof](../../documentation/verification/2026-12-21-nameless-assistant.md) is not proven overall: C5 unproven, C6 awaits human judgment.
- Review: done by the author (no reviewer subagent). Left open: specifications still say Chronicler; titles already stored keep it.

## Decisions

- Drop the name only; keep the channel conversation, its agent and its behaviour (owner, 2026-12-21). This replaces the removal of CHG-1036.
- Code identifiers, stored values and migrations keep "Chronicler"; no data is rewritten.

## Next

1. The owner looks at a channel on a running window, and at the Islands and Flat layouts still unseen since CHG-1035.
2. Merge the pull request, or ask for fixes.
3. Next candidates: report a failed quest or errand upward (owner's choice first), the rest of audit P5, tag 0.4.2-Experimental.

## Open questions

- Whether a failed quest should tell its channel.

## Sources

- `documentation/changelog/0.4.2-Experimental.md` (CHG-1037)
- `documentation/verification/2026-12-21-nameless-assistant.md`
- `documentation/backlog.md`
- `packages/service/src/harness/instructions.ts`, `packages/service/src/work/questAnswers.ts`
