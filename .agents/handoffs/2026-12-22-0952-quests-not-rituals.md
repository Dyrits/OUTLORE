# Handoff: implement the architecture review's candidates

Supersedes: 2026-12-22-0940-channel-read.md
Workspace: Outlore repository, branch `iterate/quests-not-rituals` (from `iterate/channel-read`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. Merging needs the owner's ask each time.

## State

- Verified (run 2026-12-22): CHG-1045 (candidate 1) is pull request 61, against `main`. CodeRabbit's review was asked for and had not arrived.
- Verified (run 2026-12-22): CHG-1046 (candidate 4) stops the phone's menu counting Rituals as quests. Stacked on pull request 61. The [proof](../../documentation/verification/2026-12-22-quests-not-rituals.md) has one claim unproven (C4).
- Self-review against the repository's standards left no open finding.

## Decisions

- `placementsOf` keeps its own filter: it places whatever list it is given, Rituals included, and a test holds it to that.

## Next

1. Take CodeRabbit's reviews and address them.
2. The other bugs, by the review's numbers: 5 (History shows an errand's raw state), 3 (a restart keeps Companion context marked shared).
3. Then 6, 2, 7, 9, 10, and 8 (moving folders out of `work/`) last, when no service pull request is open. Check each finding against the current code first.

## Open questions

- Removing the global thread that no screen shows changes behavior and needs the owner's yes.
- From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045, CHG-1046)
- `documentation/verification/2026-12-22-quests-not-rituals.md`
