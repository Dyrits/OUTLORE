# Handoff: implement the architecture review's candidates

Supersedes: 2026-12-22-1009-errand-one-status.md
Workspace: Outlore repository, branch `iterate/restart-companion-context` (from `iterate/errand-one-status`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. Merging needs the owner's ask each time.

## State

- Verified (run 2026-12-22): the four bugs are fixed, in a merge train: pull request 61 (CHG-1045, against `main`), 62 (1046), 63 (1047), then this branch (1048).
- Verified (run 2026-12-22): CodeRabbit's review of 61 is addressed; its reviews of 62 and 63 were asked for and had not been read.
- Verified (run 2026-12-22): the [proof](../../documentation/verification/2026-12-22-restart-companion-context.md) of CHG-1048 is proven on the fake harness.
- Self-review against the repository's standards left no open finding.

## Decisions

- A restart gives back context and not messages: messages are never replayed, and context told twice costs less than context lost.
- A stop by the owner gives nothing back, as before.

## Next

1. Take CodeRabbit's reviews and address them, merging each fix down the stack.
2. Candidates 6, 2, 7, 9, 10, and 8 (moving folders out of `work/`) last, when no service pull request is open. Check each finding against the current code first.

## Open questions

- Removing the global thread that no screen shows changes behavior and needs the owner's yes.
- From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045 to CHG-1048)
- `documentation/verification/2026-12-22-restart-companion-context.md`
