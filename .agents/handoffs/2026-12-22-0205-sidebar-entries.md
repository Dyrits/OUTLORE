# Handoff: implement the remaining agreed work

Supersedes: none
Workspace: Outlore repository, branch `iterate/sidebar-entries` (from `iterate/quest-hear-back` at `e289d35`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's ask of 2026-12-22: iterate until everything that remains is implemented, wrap up each batch, ask CodeRabbit for a review and address it, without waiting for merges. An architecture scan runs in a separate session and its refactors wait for the owner's answer there.

## State

- Verified (run 2026-12-22): batch 1 of this ask, `SidebarEntry`, `CountBadge` and `SidebarHeading` in `apps/app/src/shell/realmSidebar/` (CHG-1039). `apps/app` typecheck, Biome and 295 test files pass (2,295 tests).
- The [proof](../../documentation/verification/2026-12-22-sidebar-entries.md) is not proven overall: C5 unproven, C6 awaits the owner.
- Review: done by the author (no reviewer subagent). One Standards finding (an import past the folder's index) was fixed; none open.
- Stacked: pull request 53 (CHG-1037), then pull request 54 (CHG-1038), then this branch. CI runs only on pull requests against `main`.

## Decisions

- Look unchanged for the P5 batches, as the owner chose for the tree rows on 2026-12-20.
- The failure report to the thread above carries none of the failure's own text (owner's card, 2026-12-22).

## Next

1. Request CodeRabbit's review of this batch's pull request and address it.
2. Next buildable backlog items, none needing a design choice: read the harness model lists ahead of the first open; say how many turns an update's restart stops; check the Linux and Windows installers in CI.
3. Items needing the owner first: sidebar display modes, layout-editing toggle, scroll cue, and the drafted capabilities (computer use, check-ins).

## Open questions

- Which of the items needing design the owner wants next.

## Sources

- `documentation/backlog.md`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1039)
- `documentation/verification/2026-12-22-sidebar-entries.md`
