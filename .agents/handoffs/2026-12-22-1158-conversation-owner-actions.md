# Handoff: implement the architecture review's candidates

Supersedes: 2026-12-22-1150-lore-owner-actions.md
Workspace: Outlore repository, branch `iterate/conversation-owner-actions` (from `iterate/lore-owner-actions`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. Merging needs the owner's ask each time.

## State

- Verified (run 2026-12-22): a merge train is open: pull request 61 (CHG-1045, against `main`), 62 (1046), 63 (1047), 64 (1048), 65 (1049), 66 (1050), 67 (1051), 68 (1052), then this branch (1053, candidate 9 for the conversation).
- Verified (run 2026-12-22): the [proof](../../documentation/verification/2026-12-22-conversation-owner-actions.md) of CHG-1053 is proven; app and desktop tests pass.
- Assumed: CodeRabbit's reviews of 61 and 62 are addressed; 63 and later may still have findings to take (its free limit allows about one an hour).
- Self-review against the repository's standards left no open finding.

## Decisions

- What follows a successful write stays inside the work given to the owner action, because a deleted thread can unmount its own button before the service answers, and a disposed action reports nothing.
- `threadBackups.tsx` keeps its own error state: it saves every change at once and discards on refusal, which the one-at-a-time action would break.

## Next

1. Take CodeRabbit's reviews and address them, merging each fix down the stack.
2. Candidate 9 for the other folders (settings, editors, outposts, rituals, and the rest), and `conversation/exchangeFrame.tsx`, which this batch left.
3. Candidate 10, then candidate 8 (moving folders out of `work/`) last, when no service pull request is open. Check each finding against the current code first.

## Open questions

- Removing the global thread that no screen shows changes behavior and needs the owner's yes.
- From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045 to CHG-1053)
- `documentation/verification/2026-12-22-conversation-owner-actions.md`
