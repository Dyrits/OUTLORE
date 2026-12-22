# Handoff: implement the architecture review's candidates

Supersedes: 2026-12-22-0952-quests-not-rituals.md
Workspace: Outlore repository, branch `iterate/errand-one-status` (from `iterate/quests-not-rituals`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. Merging needs the owner's ask each time.

## State

- Verified (run 2026-12-22): the merge train is pull request 61 (CHG-1045, candidate 1, against `main`), 62 (CHG-1046, candidate 4), then this branch (CHG-1047, candidate 5).
- Verified (run 2026-12-22): CodeRabbit's review of 61 is addressed; its read-mark race is in the backlog. Its review of 62 was asked for and had not been read.
- Verified (run 2026-12-22): the [proof](../../documentation/verification/2026-12-22-errand-one-status.md) of CHG-1047 is proven for the web app.
- Self-review against the repository's standards left no open finding.

## Decisions

- Ending buttons keep reading an errand's own state: it says what can be done to that thread, not what its row shows.

## Next

1. Take CodeRabbit's reviews of 62 and of this branch's pull request.
2. The last bug, candidate 3: a restart keeps Companion context marked shared.
3. Then 6, 2, 7, 9, 10, and 8 (moving folders out of `work/`) last, when no service pull request is open. Check each finding against the current code first.

## Open questions

- Removing the global thread that no screen shows changes behavior and needs the owner's yes.
- From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045 to CHG-1047)
- `documentation/verification/2026-12-22-errand-one-status.md`
