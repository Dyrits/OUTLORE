# Handoff: Realm interface revision, batch 1 (three columns) built and verified by tests

Supersedes: `2026-12-04-1957-realm-interface-columns.md`
Workspace: Outlore repository, branch `iterate/realm-columns` (main checkout)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what is in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Build the revised Realm interface for 0.3.1-Experimental (three columns, sidebar, Outpost as main conversation, themes and Crests, dots for other hosts) from the 0.3.0 code, as agreed in `documentation/capabilities/realm-workspaces/specifications.md`. Done when batches 1 to 5 of the task list are built, reviewed and released. Batch 1 (the three columns with folding, splits and quest Pins removed) is built; the owner's live checks and acceptance of it are what remain before batch 2.

## State

- Branch `iterate/realm-columns` holds every task of batch 1: 60 `d3fc2f45`, 61 `21a67824`, 04 `da412271`, 05 `8c8c64a6`, 06 `740b2bac`, 07 `0ec67068`, 62 `3e4b5c06`, 08 `58d2b534`, 63 `e00cccc6`, 09 `929ab643`, 10 `f260452d`, 11 `b73ef5d6`, 12 `be61dbd2` (with `4465b03a`, a test's quoted paths), 13 `ee97ff47`, on top of the first increment (tasks 01, 02, 03, 14, 15; CHG-0956). The three review fixes are A `29eaa17d`, B `bd53e3ae`, C `2585ec07`. The commit that carries this handoff and the verification record sits on `2585ec07` and changes documents only.
- Where the code is: `apps/app/src/shell/columns/` (plan, state, notches, memory, host, focus, shares, the quest and errand columns), `shell/outpostViews.ts` (what each Outpost had open, the recent quests), `shell/railStore.ts` (the docked rail's hidden state and width, shared by the window frame and the host), `shell/lastOutpost.ts`, `shell/importArrangementRecents.ts` (carries recents over and deletes the old keys at first start), `shell/usePhoneViews.ts`. Terms: Column, Fold and Expand are in the glossary.
- Verified now (run by this thread's author on `2585ec07`, and by the top thread before it): `bun run typecheck` 7 of 7 workspaces, exit 0; `bun run test` exit 0, 578 files passed and 7 skipped, 4,942 tests passed and 80 skipped (a thread's sandbox skips 80, a freer one 28); `bunx biome check .` exit 0, 6 warnings and 1 info, all old; task 12's and task 13's acceptance searches print nothing. Record: `documentation/verification/2026-12-05-three-columns.md`, with each rule of Folding and notches, acceptance 4, 5 and 14 and the blueprint's Proofs marked CHECKED or UNPROVEN.
- Not run, so not proven: every check in a window or on a phone (the record's list of 16 live checks, which is the owner's), `bun run package` and its launch check, Windows and Linux. The owner has not accepted batch 1.
- Reviews: a specifications review (6 findings) and a standards review (10) of `ee97ff47` were applied by fixes A, B and C; the record maps each finding to its commit. Left open on purpose: an open errand archived has no Archived and Restore state; the wide window keeps a quest's last errand after going back to the list while the phone clears it; the resizer has no keyboard path; the tucked sidebar's top-bar toggle waits for batch 2 (below 1400 px Cmd+B and the screen edge open it); `quests/questPanel.tsx` stays at 512 lines; `useColumnMemory.ts` is 259 lines; `columnResizer.tsx` repeats `edgeResizer.tsx`'s shape.
- Documents: changelog CHG-0974 (delivery), CHG-0975 (review fixes), CHG-0976 (breaking changes for the release notes); README, architecture and glossary updated; the specification and blueprint status lines say batch 1 is built; work-in-progress is current.
- Git: `origin/iterate/realm-columns` is at `4ffd4ebd`; every commit since (19 up to `2585ec07`, 20 with this handoff's) is not pushed, and pull request #28 is open on the pushed part. Nothing is pushed by this work.

## Decisions

- CHG-0957: the errand panel keeps Fold and its close button; the channel keeps the New quest notch; a folded last column has no notch; an expanded column has Shrink; Escape only ends Expand.
- Tasks that were silent decided: Home restores an Outpost's folds and no quest, and a press reopens its quest; the Borderlands channel counts as the last Outpost; the wide Home screen is retired; the focus moves only from nothing, a control the gesture took away, the request's origin, or when forced by Escape; right notches stand flush on the column's edge; below 1400 px Cmd+B floats the sidebar. All are in CHG-0974 and CHG-0975.
- The blueprint's state 'Moved to <name>' is not built, since the channel follows the open quest; the text is left for the owner to settle.
- Never push `refs/backup/pre-crest-removal` or branch `iterate/update-fixes`: old copied Crest Browser material.
- A push to `main` or past a hook needs the owner's approval; this branch's push needs it too.

## Next

1. The owner runs the live checks of the verification record on throwaway data (`OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, outside a thread's sandbox) and `bun run package` with its launch check, and gives or withholds the acceptance of batch 1.
2. The owner answers the four questions at the end of the record (archived errand state, the last errand after going back to the list, the 'Moved to' state, a keyboard path for the resizer); fix what they decide, one task at a time.
3. With the owner's approval, push `iterate/realm-columns` (20 commits) so that pull request #28 shows batch 1.
4. Batches 2 to 5 as the blueprint orders them: the sidebar (Outposts, Status, Inbox, bottom bar, each Realm's Borderlands channel, with a top-bar toggle for the tucked sidebar), then the channel's requests, forwarding, read-only errands and background work, the theme gallery and Crests, and dots for other hosts. Their tasks are Proposed until the owner approves them.

## Open questions

The four of Next 2. The owner decides; answers go into `documentation/changelog/0.3.1-Experimental.md` and the blueprint.

## Sources

- `documentation/verification/2026-12-05-three-columns.md`
- `documentation/changelog/0.3.1-Experimental.md` (CHG-0954 to CHG-0957, CHG-0974 to CHG-0976)
- `documentation/capabilities/realm-workspaces/specifications.md`, `blueprint.md`, `tasks/`
- `documentation/work-in-progress.md`
- the quest "Three columns batch 1" journal, entries 4 to 32 (each task, review and fix report)
