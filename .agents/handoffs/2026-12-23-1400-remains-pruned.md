# Handoff: implement the architecture review's candidates

Supersedes: `2026-12-23-1310-closed-conversation.md`
Workspace: Outlore repository, branch `iterate/prune-global-remains`; `main` once its pull request is merged

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. The owner approved merging each pull request of this work once it is reviewed and its findings addressed.

## State

- Verified (merge answered, 2026-12-23): pull requests 53 to 78 are merged into `main` (the ten candidates, CHG-1058 to CHG-1061).
- Verified (commit hook, 2026-12-23): what only the closed conversation used is removed (CHG-1062), in the commit "refactor(service): remove what only the closed conversation used"; 4257 tests passed, 59 skipped. Proof: [remains](../../documentation/verification/2026-12-23-global-remains.md).
- Assumed: its pull request is to be reviewed, addressed and merged.
- Left in place on purpose: the proposal card's Outpost and tier choices (the owner still picks on a channel's cards), the stored `outpost_path` and `tier` columns, and the outpost note on a channel message (it tells the channel's assistant its folder).

## Decisions

- When an errand ends with no result, the channel gets the quest's last reply (the owner, 2026-12-23; CHG-1059).
- The global conversation is removed and its messages stay stored (the owner, 2026-12-23; CHG-1061).
- The navigation verbs (`onOpenMission`, `onOpenThread` passed through many files) are left: removing that takes a design of its own.
- The desktop's imports of the app stay: all are `import type`, so no build depends on them.

## Next

1. Get the CHG-1062 pull request reviewed, address it and merge it.
2. Split `apps/app/src/quests/questPanel.tsx`, at the 512-line limit, with its next change.

## Open questions

From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045 to CHG-1062)
