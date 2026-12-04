# Handoff: Realm interface revision for 0.3.1-Experimental

Supersedes: `2026-12-02-0900-arrangements-splits-batch5.md`
Workspace: OUTLORE, branch `iterate/dev-hot-reload`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Replace the 0.3.0 interface with the one agreed on 2026-12-03 and 04 (sidebar, channel with quest and errand columns, the Outpost as main conversation, a theme gallery, the owner's Crests) and release it as 0.3.1-Experimental with the accepted update fixes.

## State

- Verified (test run and a fresh reproduction): the live development server (`bun run dev`, CHG-0932) and the update fixes (CHG-0970 to CHG-0973) are on this branch, merged by "Merge the update fixes into the 0.3.1 line" (`42dfc554`). Proof: `documentation/verification/2026-12-04-wrap-up-merge.md`, all five claims reproduced; overall not fully proven (no visible window, Android phone, packaged app, Windows, Linux or release run).
- Verified (file read): the design is "Design the 0.3.1 interface and split it into proposed tasks" (`a06bd321`): blueprint, decision records 0032 to 0035 (proposed), 59 task files, each Proposed. No task is approved or started, and none of the new interface is built.
- Verified (`git fetch`, 2026-12-04): `origin/main` was `469105e4` and held nothing this branch lacks. At the time of writing nothing after it is pushed.
- Assumed: the draft release 0.3.0-Experimental is deleted, and its tag and `archive/0.3.0-Experimental` remain on the remote.
- Review findings still open, all waiting on the owner: see Open questions.

## Decisions

- The next release is 0.3.1-Experimental, built on the 0.3.0 code; there is no 0.2.16 (CHG-0949, CHG-0950).
- The agreed behavior is the Realm workspaces specifications; the changelog records CHG-0931 to CHG-0948 say how it was agreed.
- Migrations 0086 to 0089 are reserved in the blueprint; unmerged work runs only on a throwaway data folder.
- A push to `main` publishes no release or web app; those need a tag.

## Next

1. Get the owner's answers to the two publication questions below. If either asks for removal, rewrite the unpushed commits from `0ce59021` onward, the merge included, keeping a backup ref.
2. Push this branch to `origin/main`, which needs the owner's approval.
3. Present the unconfirmed design choices (CHG-0951, the blueprint's Open list) and the task breakdown; start no task before the owner approves it.

## Open questions

All for the owner.

- May the 8 Crests embedded in `documentation/art-direction/2026-12-04-sidebar-and-panels.html` be published? Publishing cannot be undone. The push waits for this.
- Should the path and color data copied from Crest Browser's MPL-2.0 code be removed from `documentation/research/crest-forge-2026-12-03.md` before the push (recommended: yes)? The push waits for this.
- Do pane notches and Fold of 0.2.15-Pre-Alpha stay? The design drops them without an agreement (recommended: keep); task 13 waits.
- The other unconfirmed design choices listed in CHG-0951 and the blueprint's Open list, and approval of the tasks.

## Sources

- [Specifications](../../documentation/capabilities/realm-workspaces/specifications.md), [blueprint](../../documentation/capabilities/realm-workspaces/blueprint.md), [tasks](../../documentation/capabilities/realm-workspaces/tasks/)
- [Changelog 0.3.1-Experimental](../../documentation/changelog/0.3.1-Experimental.md), [work in progress](../../documentation/work-in-progress.md)
- [Wrap-up proof](../../documentation/verification/2026-12-04-wrap-up-merge.md), [update fixes proof](../../documentation/verification/2026-12-04-update-fixes/README.md)
- [Specification challenge](../../documentation/research/realm-ui-spec-challenge-2026-12-04.md), [0.3.0-Experimental review](../../documentation/research/0.3.0-experimental-review-2026-12-04.md)
