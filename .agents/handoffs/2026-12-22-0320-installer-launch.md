# Handoff: implement the remaining agreed work

Supersedes: 2026-12-22-0235-restart-turn-count.md
Workspace: Outlore repository, branch `iterate/installer-launch` (from `iterate/restart-turn-count`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's ask of 2026-12-22: iterate until everything that remains is implemented, wrap up each batch, ask CodeRabbit for a review and address it, without waiting for merges. An architecture scan runs in a separate session and its refactors wait for the owner's answer there.

## State

- Verified (run 2026-12-22): batch 4 of this ask, the Linux and Windows installers started in CI (CHG-1042). Manual run 50959208223 passed all four desktop package jobs.
- The [proof](../../documentation/verification/2026-12-22-installer-launch.md) is proven.
- Review: done by the author (no reviewer subagent); no finding open.
- Stacked: pull request 53 (CHG-1037), 54 (CHG-1038), 55 (CHG-1039), 56 (CHG-1040), 57 (CHG-1041), then this branch. CI runs only on pull requests against `main`, so a stacked one is checked by a manual run or after retargeting.
- CodeRabbit allows about one free review an hour: 56 asked at 03:04Z, 57 and this branch's pull request still to ask.

## Decisions

- None beyond the batches' changelog entries.

## Next

1. Ask CodeRabbit for the reviews still missing and address what it finds.
2. Backlog items that may need no choice from the owner: the conventions debt as code is touched; check each other entry for what is already decided.
3. Items needing the owner first: a copy of the data folder before an update (its place and how long it is kept), sidebar display modes, layout-editing toggle, scroll cue, and the drafted capabilities (computer use, check-ins).

## Open questions

- Which of the items needing a choice the owner wants next.

## Sources

- `documentation/backlog.md`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1042)
- `documentation/verification/2026-12-22-installer-launch.md`
