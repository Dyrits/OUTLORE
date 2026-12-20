# Handoff: the sidebar's tree rows

Supersedes: none
Workspace: Outlore repository, branch `iterate/sidebar-tree-rows` (from `main` at `77c2729`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Audit P5's remaining tree rows: the sidebar's Outpost headings, Borderlands, quests and errands draw through one row component, with the look unchanged. Done when the owner has seen the tree on a running window and merged the branch.

## State

- Verified (run 2026-12-20): `TreeRow` and `treeRowRules.ts` in `apps/app/src/shell/realmSidebar/`; the three callers (`outpostHeadingRow.tsx`, `outpostTree.tsx`, `outpostTreeRows.tsx`) use it. Work commit `c97bc40` ("Share one row among the sidebar's tree rows (CHG-1034)"). `apps/app` typecheck, Biome and the 292 test files pass (2,276 tests); `packages/service` tests cannot run in the cloud.
- Verified: three mutations of the row were each caught by `treeRow.test.ts`.
- Assumed: that the rows look as before (read from the diff only; no live app). The proof ([proof](../../documentation/verification/2026-12-20-sidebar-tree-rows.md)) is not proven overall: C5 and C7 unproven, C6 awaits human judgment.
- Review: done by the author in two passes (no reviewer subagent). One Standards finding (a fallback fold size) was fixed; no findings are open.

## Decisions

- One `TreeRow`, look unchanged (owner's card, 2026-12-20); fold glyphs stay the text marks, not the app's chevron.
- A row with no fold place and no menu is itself the button (the errand row).
- Out of scope, still in the backlog: the Activity cards, the Inbox row, section titles and the sidebar's display modes.

## Next

1. The owner looks at the tree on a running window (hover, selected, fold, menu, drag, a few themes).
2. Merge the pull request, or ask for fixes.
3. Next backlog candidates: the rest of P5, Island frame (P3), release 0.4.2-Experimental (not tagged yet).

## Open questions

- Should the fold marks move to the app's `FoldChevron` later? The owner declined it for this batch.

## Sources

- `documentation/changelog/0.4.2-Experimental.md` (CHG-1034)
- `documentation/verification/2026-12-20-sidebar-tree-rows.md`
- `documentation/backlog.md` (audit P5)
- `apps/app/src/shell/realmSidebar/treeRow.tsx`, `apps/app/src/ui/listRow.tsx`
