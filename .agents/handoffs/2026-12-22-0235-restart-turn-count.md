# Handoff: implement the remaining agreed work

Supersedes: 2026-12-22-0215-models-read-ahead.md
Workspace: Outlore repository, branch `iterate/restart-turn-count` (from `iterate/models-read-ahead`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's ask of 2026-12-22: iterate until everything that remains is implemented, wrap up each batch, ask CodeRabbit for a review and address it, without waiting for merges. An architecture scan runs in a separate session and its refactors wait for the owner's answer there.

## State

- Verified (run 2026-12-22): batch 3 of this ask, the update question counting the turns a restart stops (CHG-1041). Typecheck and Biome pass; the suite result is in the proof.
- The [proof](../../documentation/verification/2026-12-22-restart-turn-count.md) is not proven overall: C4 unproven, C5 awaits the owner.
- Review: done by the author (no reviewer subagent); no finding open.
- Stacked: pull request 53 (CHG-1037), 54 (CHG-1038), 55 (CHG-1039, CodeRabbit's finding fixed), 56 (CHG-1040, review asked again after a rate limit), then this branch. CI runs only on pull requests against `main`.

## Decisions

- The count is read through the existing host update view, not a new request.

## Next

1. Ask CodeRabbit for review on the pull requests that have none yet (one free review per hour) and address what it finds.
2. Next buildable backlog items: check the Linux and Windows installers in CI; a copy of the data folder before an update (needs its place and how long it is kept).
3. Items needing the owner first: sidebar display modes, layout-editing toggle, scroll cue, and the drafted capabilities (computer use, check-ins).

## Open questions

- Which of the items needing design the owner wants next.

## Sources

- `documentation/backlog.md`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1041)
- `documentation/verification/2026-12-22-restart-turn-count.md`
