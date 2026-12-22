# Handoff: implement the architecture review's candidates

Supersedes: 2026-12-22-1210-settings-owner-actions.md
Workspace: Outlore repository, branch `iterate/remaining-owner-actions` (from `iterate/settings-owner-actions`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. Merging needs the owner's ask each time.

## State

- Verified (run 2026-12-22): a merge train is open: pull request 61 (CHG-1045, against `main`), 62 (1046), 63 (1047), 64 (1048), 65 (1049), 66 (1050), 67 (1051), 68 (1052), 69 (1053), 70 (1054), then this branch (1055, the last unguarded actions of candidate 9).
- Verified (run 2026-12-22): the [proof](../../documentation/verification/2026-12-22-one-shot-actions.md) of CHG-1055 is proven; app and desktop tests pass.
- Assumed: CodeRabbit's reviews of 61 to 63 are addressed; 64 and later may still have findings to take (its free limit allows about one an hour).
- Self-review against the repository's standards left no open finding.

## Decisions

- One button's action at a time on a card; switches take the newest answer, so that no flip is dropped.
- Choices that save as they are chosen (`settings.tsx`, `workshopCompanions.tsx`, `realmSettingsSection.tsx`, the crest, a Realm's look and theme, the update switch, `threadBackups.tsx`) keep their own error state: a one-at-a-time action would drop the second choice.
- Resume and Retry share one guard per conversation pane, apart from the pane's other actions, which keep taking the newest answer.

## Next

1. Take CodeRabbit's reviews and address them, merging each fix down the stack.
2. What is left of candidate 9 changes no behavior: moving states that already block a second press to the shared owner action (`presetNameForm`, `presetOverwrite`, `keyAccountForm`, `secretField`, `realmDeleteCard`, `hostsCard`, `conversation/exchangeFrame.tsx`, and the outpost, update and connector forms).
3. Candidate 10, then candidate 8 (moving folders out of `work/`) last, when no service pull request is open. Check each finding against the current code first.

## Open questions

- Removing the global thread that no screen shows changes behavior and needs the owner's yes.
- From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045 to CHG-1055)
- `documentation/verification/2026-12-22-one-shot-actions.md`
