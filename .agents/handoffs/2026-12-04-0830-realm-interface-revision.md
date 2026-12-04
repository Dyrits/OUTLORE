# Handoff: Realm interface revision for 0.3.1-Experimental, ready to push

Supersedes: `2026-12-04-0805-realm-interface-revision.md`
Workspace: OUTLORE, branch `iterate/dev-hot-reload`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Replace the 0.3.0 interface with the one agreed on 2026-12-03 and 04 and release it as 0.3.1-Experimental with the accepted update fixes.

## State

- Verified (test run and a fresh reproduction, before the rewrite below): the live development server and the update fixes are on this branch, merged by "Merge the update fixes into the 0.3.1 line" (`42dfc554`). Proof: `documentation/verification/2026-12-04-wrap-up-merge.md`; overall not fully proven (no visible window, Android phone, packaged app, Windows, Linux or release run).
- Verified (file read): the design is "Design the 0.3.1 interface and split it into proposed tasks" (`a06bd321`); 59 task files, each Proposed. No task is approved or started, and none of the new interface is built.
- Verified (`git diff`, search of the commits to be pushed): the unpushed commits were rewritten to drop material copied from Crest Browser from `documentation/research/crest-forge-2026-12-03.md` (CHG-0953). Code is unchanged.
- The old commits remain only locally: `refs/backup/pre-crest-removal`, and the branch `iterate/update-fixes` with its worktree. Neither may be pushed.
- Assumed: after this file is committed, the push to `origin/main` is requested from the owner; check `git rev-list --left-right --count origin/main...HEAD` for whether it happened.

## Decisions

- The next release is 0.3.1-Experimental, built on the 0.3.0 code; there is no 0.2.16 (CHG-0949, CHG-0950).
- The eight Crests in the mockup may be published; the whole set needs its own confirmation (CHG-0953, task 46).
- Pane notches and Fold of 0.2.15-Pre-Alpha stay (CHG-0953).
- Migrations 0086 to 0089 are reserved in the blueprint; unmerged work runs only on a throwaway data folder.
- A push to `main` publishes no release or web app; those need a tag.

## Next

1. Confirm the push to `origin/main`; if it has not happened, it needs the owner's approval.
2. Revise batch 1 of the blueprint and tasks 01, 06 to 09 and 13 so that pane notches and Fold stay.
3. Present the unconfirmed design choices (CHG-0951, the blueprint's Open list) and the task breakdown; start no task before the owner approves it.

## Open questions

For the owner: the unconfirmed design choices, including whether the whole Crest set may be published, and approval of the tasks.

## Sources

- [Specifications](../../documentation/capabilities/realm-workspaces/specifications.md), [blueprint](../../documentation/capabilities/realm-workspaces/blueprint.md), [tasks](../../documentation/capabilities/realm-workspaces/tasks/)
- [Changelog 0.3.1-Experimental](../../documentation/changelog/0.3.1-Experimental.md), [work in progress](../../documentation/work-in-progress.md)
- [Wrap-up proof](../../documentation/verification/2026-12-04-wrap-up-merge.md)
