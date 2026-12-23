# Handoff: implement the architecture review's candidates

Supersedes: 2026-12-23-0052-noted-items.md
Workspace: Outlore repository, `main` once this branch (`iterate/also-noted`) is merged

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. Later that day the owner approved merging each pull request of this work once it is reviewed and its findings addressed.

## State

- Verified (run 2026-12-23): all ten candidates are in `main` (pull requests 53 to 74, CHG-1045 to CHG-1057).
- Verified (run 2026-12-23): the phone fix is merged (pull request 75, CHG-1058, merge `bf72fb5c`).
- Two noted items (CHG-1060, pull request 77) are reviewed; its [proof](../../documentation/verification/2026-12-23-shared-buttons-and-source-rule.md) is proven. It also mutes quest answers in three tests of `harness/harnesses.test.ts` that failed when the channel's assistant started a harness before the count.
- Verified (run 2026-12-23): the channel fix is draft pull request 76, branch `iterate/channel-hears-ended-errand` (CHG-1059), not yet reviewed. That branch has its own handoff, `2026-12-23-0030-ended-errand.md`.

## Decisions

- **Do not merge pull request 76 before the owner answers** what the channel gets when an errand ends with no result.
- The navigation verbs (`onOpenMission`, `onOpenThread` passed through many files) are left: removing that takes a design of its own, not a cleanup.
- The desktop's imports of the app stay: all are `import type`, so no build depends on them.

## Next

1. Merge pull request 77 once its check is green, if it is not merged.
2. Have pull request 76 reviewed. Take the owner's answer on the channel, then merge, rework or close it. Its `AGENTS.md` line and changelog entry conflict with `main`.
3. Split `apps/app/src/quests/questPanel.tsx`, at the 512-line limit, with its next change.

## Open questions

- What the channel gets when an errand ends with no result.
- Removing the global thread that no screen shows changes behavior and needs the owner's yes (asked on 2026-12-23).
- From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045 to CHG-1060)
- `documentation/verification/2026-12-23-shared-buttons-and-source-rule.md`
