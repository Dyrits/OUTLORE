# Handoff: implement the remaining agreed work

Supersedes: 2026-12-22-0205-sidebar-entries.md
Workspace: Outlore repository, branch `iterate/models-read-ahead` (from `iterate/sidebar-entries` at `2b87df2`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's ask of 2026-12-22: iterate until everything that remains is implemented, wrap up each batch, ask CodeRabbit for a review and address it, without waiting for merges. An architecture scan runs in a separate session and its refactors wait for the owner's answer there.

## State

- Verified (run 2026-12-22): batch 2 of this ask, the model lists read ahead (CHG-1040). The whole suite passed (679 files, 5,543 tests); the two test files touched pass after the last tests were added (17 tests); service typecheck and Biome pass.
- The [proof](../../documentation/verification/2026-12-22-models-read-ahead.md) is not proven overall: C8 (real harnesses) unproven.
- Review: done by the author (no reviewer subagent); no finding open.
- Stacked: pull request 53 (CHG-1037), 54 (CHG-1038), 55 (CHG-1039), then this branch. CI runs only on pull requests against `main`.

## Decisions

- A kept list is refreshed behind the next ask, not on a timer: same wait for the owner, no tool launched while nobody looks.

## Next

1. Request CodeRabbit's review of this batch's pull request and of pull request 55 if it has not arrived, and address them.
2. Next buildable backlog items, none needing a design choice: say how many turns an update's restart stops; check the Linux and Windows installers in CI.
3. Items needing the owner first: sidebar display modes, layout-editing toggle, scroll cue, and the drafted capabilities (computer use, check-ins).

## Open questions

- Which of the items needing design the owner wants next.

## Sources

- `documentation/backlog.md`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1040)
- `documentation/verification/2026-12-22-models-read-ahead.md`
