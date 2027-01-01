# Handoff: remove Outpost/Quest overflow menus and align panel resize cursor

Supersedes: none
Workspace: Dyrits/OUTLORE, branch `fix/sidebar-menus-and-resize-cursor`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Remove the redundant `⋯` overflow menus on Outpost and Quest rows now that right-click menus handle them, and fix the panel/sidebar resize cursor offset in the Islands layout so the resize cursor aligns with panel borders and spans the seam. Done when the pull request against `main` passes CI/review and the owner confirms the live window look and feel.

## State

- Work and proof committed on `fix/sidebar-menus-and-resize-cursor` (based on `origin/main` `1362bfa7`, `0.4.5-Experimental`): `90c8b90a` "Remove Outpost/Quest overflow menus and align panel resize cursor" (verified with `git log -n 1`).
- Independent Standards review (`STD-1`–`STD-8`) and Specifications review (`SPEC-1`–`SPEC-4`) ran against the diff; every finding was resolved and verified by the original reviewers, with zero open findings (verified in session review outputs).
- Proof: `documentation/verification/2027-01-01-sidebar-menus-and-resize-cursor.md` — overall verdict **not proven**: C1–C5 **proven** (before-and-after / mutation checks failed as expected in an isolated worktree, passed on end state, and reproduced by a fresh-context run); C6 **awaiting human judgment** (live desktop window check not run).
- Regression checks on the end state passed (verified by command exit 0): `bun run check` (2,403 files, 0 errors, 6 pre-existing warnings, 1 pre-existing info), `bun run typecheck` (all 7 workspaces), and `bun run test` (734 passed, 4 skipped / 738 files; 5,768 passed, 28 skipped / 5,796 tests).
- Remote check: `origin/main` stands at `1362bfa7` with nothing behind (verified with `git fetch origin`).

## Decisions

- Removed `⋯` buttons and inline `TreeActionMenu` from `OutpostHeadingRow`, `OutpostQuestRow`, and `TreeRow` (deleting unused `treeActionMenu.tsx` and `useFocusReturn.ts`), and hid the `ActionMenu` button on desktop/wide-web `ChannelQuests` rows while keeping it on touch (`isTouch`) and wide native (`Platform.OS !== "web"`) screens so non-pointer devices keep row actions.
- Added `ContextMenu` and `Shift+F10` keyboard handling plus `(0, 0)` bounding-box fallback in `ContextMenuArea` (`contextMenuRules.ts`), and wired native-only `onLongPress` via `useContextMenuOpen()` on `TreeRow` so keyboard-only macOS users and wide native devices can open Outpost, Borderlands, and Quest menus without `⋯` buttons.
- Made `EdgeResizer` (`edgeResizerRules.ts`) span `gap + 8` (4 px overhang on each border beside the gap; 8 px centered when `gap = 0`) and wired the active gap in `WideShell` (`wideShellSidebar.tsx`), `Stage`, and `useDetailsColumn`, plus aligned `WideShell`'s round collapse handles to `frame.gap`.
- Left `PhoneOutposts` and open conversation header `QuestActions` menus untouched because neither has a secondary-click replacement.

## Next

1. Review the pull request against `main`, address any CI or review feedback, and merge at the owner's approval.
2. Owner live check (C6 in the proof): hover and drag the left/right docked sidebar, floating overlay sidebar, and channel/side-panel seams in Islands (`gap = 8, 14, 20`) and Flat layouts; check scrollbar clearance and right-click / `Shift+F10` menus on Outpost, Borderlands, and Quest rows.
3. Once accepted, record a Delivery entry in the next release's changelog file.

## Open questions

- Does the `gap + 8` resize hit strip feel natural across larger Islands gaps (`14`, `20`), and does the 4 px overhang clear scrollbars cleanly in a live window (C6)? The owner answers on a running window.

## Sources

- Proof: `documentation/verification/2027-01-01-sidebar-menus-and-resize-cursor.md`
- Working state: `documentation/work-in-progress.md`
- Specifications: `documentation/capabilities/realm-workspaces/specifications.md`
- Conventions: `documentation/conventions.md`
- Work commit: `90c8b90a` ("Remove Outpost/Quest overflow menus and align panel resize cursor")
