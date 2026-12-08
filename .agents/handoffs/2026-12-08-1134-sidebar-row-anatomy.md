# Handoff: sidebar row anatomy (audit P5)

Supersedes: none
Workspace: dyrits/outlore, local branch `worktree/row-anatomy` in `.worktrees/row-anatomy`, pushed as `claude/project-thread-6cu04u`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

One row anatomy for list rows that carry buttons of their own, with no button inside another and no change to look or behaviour. Done when the pull request is reviewed, the owner has decided the busy-Archive difference and looked at the History tab, and the branch is merged.

## State

- Verified (git log): the work commit is "Give the History rows one row with its buttons side by side (CHG-0985)", `1a98e916`, on top of `ca0b9844` (`origin/main` when written).
- Verified (test and harness runs): nested-button tests fail on the base and pass; 5017 tests passed and 28 skipped; the 7-workspace typecheck and Biome pass; screenshots, element boxes, presses and Tab order are identical to the base in the Electron harness.
- Verified (proof): overall not proven. C6 failed: while an Archive or Delete is at work, the web no longer shades the row under that button, and on Android, from source only, a tap on its icon no longer opens the quest. C5 (Android) is unproven and C7 (the running app) awaits the owner.
- Review: standards findings all resolved; specifications finding SPC-01 (the difference above) stays open for the owner. The wrap-up would hold the push on it; it went on because the owner had said to carry the work to the end and open a pull request, and nothing is merged.
- The pull request is opened after this file is written, and a CodeRabbit review is asked for on it (assumed: check the pull requests of `claude/project-thread-6cu04u`).

## Decisions

- The owner: open a pull request, ask CodeRabbit to review, and fix nothing from that review for now (project conversation, 2026-12-08). No release now.
- A Ritual's row gets no fold: a chevron would change what is shown (CHG-0985).
- The phone's Outpost row keeps its own layout: its buttons already sit side by side (CHG-0985).

## Next

1. Wait for the owner's word before changing anything for CodeRabbit's findings.
2. The owner decides the busy-Archive difference and looks at the History tab on the desktop and a phone.
3. After the Realm interface stack (`iterate/realm-columns`, batches 2 to 4) reaches `main`, rebase if this is still open: both append to the 0.3.1-Experimental changelog. Its sidebar tree rows are a later candidate for the shared row.

## Open questions

- Keep the busy-Archive difference, or ask for the old behaviour back? The owner.
- The batch was picked on a local `main` at `469105e4`, behind `origin/main`; whether "the next batch" meant the Proposed Realm interface tasks instead is the owner's to say.

## Sources

- `documentation/changelog/0.3.1-Experimental.md` (CHG-0985)
- `documentation/verification/2026-12-08-row-anatomy.md`
- `documentation/architecture-audit/architecture-audit-2026-11-24-0731.html` (P5)
- `apps/app/src/ui/listRow.tsx`, `apps/app/src/shell/questListRows.tsx`
