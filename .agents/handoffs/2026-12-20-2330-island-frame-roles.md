# Handoff: the Island frame as named roles

Supersedes: none (forked from `2026-12-20-2300-sidebar-tree-rows.md`)
Workspace: Outlore repository, branch `iterate/island-frame` (from `main` at `1650f2d`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Audit P3: the window's parts stop branching on a null Islands frame and ask one frame module for their role, with no visible change. Done when the owner has seen the window in the Islands and Flat layouts and merged the branch.

## State

- Verified (run 2026-12-20): `apps/app/src/foundation/frameRoles.ts` holds `frameRolesOf` and `useFrameRoles`; the wide shell, top bar, pane strip, column slot, column host, column plan, sidebar, sidebar overlay and shell use it; no `islands === null` is left in `apps/app/src`. Work commit `58d1e78` ("Give the window's parts one frame with named roles (CHG-1035)"). `apps/app` typecheck, Biome and the 294 test files pass; `packages/service` tests cannot run in the cloud.
- Verified: four mutations of the roles were each caught by `frameRoles.test.ts` and `sidebarOverlayFrame.test.ts`.
- Assumed: that the window looks as before in both layouts (read from the diff only). The [proof](../../documentation/verification/2026-12-20-island-frame-roles.md) is not proven overall: C8 unproven, C7 awaits human judgment.
- Review: done by the author in two passes (no reviewer subagent). One note, not fixed: the narrow top bar keeps its own `topIconActive` style, which repeats the flat role's value.
- The owner answered yes to removing the Chronicler (CHG-1036, backlog); nothing built.

## Decisions

- One frame that always exists, with named roles (owner's card, 2026-12-20); the layout-editing toggle stays in the backlog.
- `ColumnSlot` takes a `frame` prop in place of `islands`.

## Next

1. The owner looks at the window in Islands and Flat.
2. Merge the pull request, or ask for fixes.
3. Next candidates: the Chronicler removal (confirm its scope first: channel conversations, the service's global thread, stored data), the rest of audit P5, tag 0.4.2-Experimental.

## Open questions

- What the Chronicler removal covers beyond its screen.

## Sources

- `documentation/changelog/0.4.2-Experimental.md` (CHG-1035, CHG-1036)
- `documentation/verification/2026-12-20-island-frame-roles.md`
- `documentation/backlog.md`
- `apps/app/src/foundation/frameRoles.ts`, `apps/app/src/foundation/islands.ts`
