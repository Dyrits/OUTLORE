# Handoff: Realm interface revision, first column increment

Supersedes: `2026-12-04-0830-realm-interface-revision.md`
Workspace: Outlore repository, branch `iterate/realm-columns` (main checkout)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Build the revised Realm interface for 0.3.1-Experimental (three columns, sidebar, Outpost as main conversation, themes and Crests, dots for other hosts) from the 0.3.0 code, as agreed in `documentation/capabilities/realm-workspaces/specifications.md`. Done when batches 1 to 5 of the task list are built, reviewed and released.

## State

- Branch `iterate/realm-columns` holds the five approved tasks (01 column plan, 02 Outpost views store, 03 panel list, 14 Reply only in channels, 15 New Ritual button), both review rounds applied (CHG-0956, commits `de8ebc1e` code and `044aad66` documents), and a note on the bottom bar in task 26 (`f8b10ba0`). Nothing from the branch was on origin before the push that follows this handoff.
- Verified now: nothing behind origin/main (`git rev-list --left-right --count origin/main...HEAD` printed 0 and 14 before the last commits); the working tree held only the task 26 edit, now committed.
- Recorded, not rerun now: typecheck (7 workspaces), Biome (6 old warnings, 1 info), full suite 573 files and 4,954 tests passed, links 0 broken. Proof: `documentation/verification/2026-12-04-column-batch-1-review-fixes.md`. Only a document changed after it.
- Not proven: live window and phone checks of tasks 14 and 15 (the owner's), a packaged app, a real release run.
- Tasks 01 to 03 are not mounted on any screen yet; only New Ritual and the removed Reply on wide quest and errand messages are visible.
- Review: two independent reviews of the increment were applied; no finding is open.

## Decisions

- Continue from the 0.3.0 code, with 0.2.15-Pre-Alpha as the behavior reference (CHG-0931, CHG-0949, CHG-0950).
- Pane folding stays (CHG-0953, CHG-0955). Escape is new, not 0.2.15 behavior; the owner said only Escape-to-shrink for an expanded column (Q77), not yet written into the documents.
- Task 26 builds one flat bottom bar like Crest Browser's, not a nested bar (owner, 2026-12-04, noted in the task).
- Never push `refs/backup/pre-crest-removal` or branch `iterate/update-fixes`: old copied Crest Browser material.

## Next

1. Record the owner's pending answers: Q72 to Q75 (four folding choices; the assistant recommends yes to Q72, Q73, Q74 and Q75; none is answered), Q77 (only Escape-to-shrink), Q76 (approval of tasks 04 to 13, 16 and 60 to 63).
2. After Q76, start the unblocked tasks of batch 1 in the order of the task files' dependencies.
3. Owner checks in the dev window: Comment replaces Reply on wide quest messages; New Ritual names its Outpost, also one with no folder; no button on the phone.

## Open questions

Q72 to Q77 above. The owner decides; answers go into `documentation/changelog/0.3.1-Experimental.md` and the blueprint's Open list.

## Sources

- `documentation/capabilities/realm-workspaces/specifications.md`, `blueprint.md`, `tasks/`
- `documentation/changelog/0.3.1-Experimental.md` (CHG-0953 to CHG-0956)
- `documentation/verification/2026-12-04-column-batch-1-review-fixes.md`
- `documentation/work-in-progress.md`
