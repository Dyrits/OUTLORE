# Handoff: implement the architecture review's candidates

Supersedes: 2026-12-23-0211-channel-after-merges.md
Workspace: Outlore repository, branch `iterate/channel-hears-ended-errand` (holds `main` at `f9c7afdd`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. Later that day the owner approved merging each pull request of this work once it is reviewed and its findings addressed.

## State

- Verified (run 2026-12-23): the ten candidates, the phone fix (CHG-1058) and two noted items (CHG-1060) are merged into `main` (pull requests 53 to 75 and 77).
- The channel fix (CHG-1059) is draft pull request 76, on this branch; its [proof](../../documentation/verification/2026-12-23-ended-errand.md) is proven. CodeRabbit reviewed it (run 2026-12-23): an errand ending in an archived quest now posts nothing ([proof](../../documentation/verification/2026-12-23-ended-errand-archived-quest.md)).
- Left as they are, with the reason on the pull request: background work of an errand marked done or archived follows the rules that existed before (abandoned work settles nothing; an archived errand holds nothing).

## Decisions

- **Do not merge pull request 76 before the owner answers** what the channel gets when an errand ends with no result. It builds the recommended choice, the quest's last reply; the others were to give the quest another turn, or to leave the channel without an answer.
- The navigation verbs (`onOpenMission`, `onOpenThread` passed through many files) are left: removing that takes a design of its own, not a cleanup.
- The desktop's imports of the app stay: all are `import type`, so no build depends on them.

## Next

1. Take the owner's answer on the channel, then merge, rework or close pull request 76. If it is closed, `main` keeps the handoff `2026-12-23-0200-after-phone-merge.md`.
2. Split `apps/app/src/quests/questPanel.tsx`, at the 512-line limit, with its next change.

## Open questions

- What the channel gets when an errand ends with no result.
- Removing the global thread that no screen shows changes behavior and needs the owner's yes (asked on 2026-12-23).
- From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045 to CHG-1060)
- `documentation/capabilities/realm-workspaces/specifications.md` and `blueprint.md` (what a quest sends its Outpost)
- `documentation/verification/2026-12-23-ended-errand.md` and `2026-12-23-ended-errand-archived-quest.md`
