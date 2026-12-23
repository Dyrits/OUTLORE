# Handoff: implement the architecture review's candidates

Supersedes: `2026-12-23-1226-after-channel.md`
Workspace: Outlore repository, branch `iterate/remove-global-thread`; `main` once its pull request is merged

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. The owner approved merging each pull request of this work once it is reviewed and its findings addressed.

## State

- Verified (run 2026-12-23): pull requests 53 to 77 are merged into `main` (the ten candidates, CHG-1058 to CHG-1060).
- Verified (commit hook, 2026-12-23): the global conversation is closed (CHG-1061) in the commit "refactor(service)!: close the conversation no screen shows"; 4256 tests passed, 59 skipped. Proof: [closed conversation](../../documentation/verification/2026-12-23-closed-conversation.md), six claims proven.
- Assumed: its pull request is to be reviewed, addressed and merged.
- Not run: a real harness, the running app, an install that holds the conversation from an earlier version.
- The review of CHG-1061 was made by its author, on both axes; no finding is left open. One test run had a single failure in `packages/service/test/work/forwarding.test.ts` that three reruns did not show again.

## Decisions

The owner, 2026-12-23:

- When an errand ends with no result, the channel gets the quest's last reply (built, CHG-1059).
- The global conversation is removed and its messages stay stored; other threads can no longer write to it (built, CHG-1061).

Kept from before:

- The navigation verbs (`onOpenMission`, `onOpenThread` passed through many files) are left: removing that takes a design of its own.
- The desktop's imports of the app stay: all are `import type`, so no build depends on them.

## Next

1. Get the CHG-1061 pull request reviewed, address it and merge it.
2. Remove what only the closed conversation used and still stands: the `outpostPath` and `realmId` fields of `ReplyToMessage` (contracts and app), the tier and Outpost choice of a proposal card (`suggestionStore.ts`, `apps/app/src/conversation/suggestionChoices.ts`), the `outpost` and `tier` arguments of `suggest_mission`, the `outpost` and `origin` arguments of `create_ritual`, and the instruction lines that describe them. Check first what each still serves.
3. Split `apps/app/src/quests/questPanel.tsx`, at the 512-line limit, with its next change.

## Open questions

From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045 to CHG-1061)
- `documentation/capabilities/mission-coordination/specifications.md` (the global conversation is closed)
