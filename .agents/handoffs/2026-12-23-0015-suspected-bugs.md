# Handoff: implement the architecture review's candidates

Supersedes: 2026-12-22-2306-work-folders-review.md
Workspace: Outlore repository, branch `iterate/thread-switch-keeps-screen` (from `main`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. Later that day the owner approved merging each pull request of this work once it is reviewed and its findings addressed.

## State

- Verified (run 2026-12-23): all ten candidates are in `main` (pull requests 53 to 74, CHG-1045 to CHG-1057).
- Verified (run 2026-12-23): the review's suspected phone bug was real and is fixed on this branch, commit "fix(app): changing thread on a phone keeps the screen" (CHG-1058); its [proof](../../documentation/verification/2026-12-23-thread-switch.md) is proven.
- Verified (run 2026-12-23): the review's other suspected bug is real and not fixed. A quest replies while an errand works; the errand is then stopped, archived, or ends without reporting; the channel never gets an answer (`answerAfterWork` in `packages/service/src/work/reportAbove.ts` is not reached).
- Self-review against the repository's standards left no open finding.

## Decisions

- While another thread loads, the one before stays on screen and can be used; what is seen is what is acted on.
- What the channel gets when an errand ends with no result is the owner's choice, asked on 2026-12-23 and not yet answered. Recommended: the quest's last reply.

## Next

1. Take CodeRabbit's review of this branch's pull request, and merge it when addressed and green.
2. Build the owner's choice for the channel, test-first.
3. The review's "Also noted" items: column header buttons, navigation verbs, the "host only / device only" rule written twice, the desktop's relative import of the app. Check each against the current code first.

## Open questions

- What the channel gets when an errand ends with no result.
- Removing the global thread that no screen shows changes behavior and needs the owner's yes (asked on 2026-12-23).
- From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045 to CHG-1058)
- `documentation/capabilities/realm-workspaces/specifications.md` (what a quest sends its Outpost)
- `documentation/verification/2026-12-23-thread-switch.md`
