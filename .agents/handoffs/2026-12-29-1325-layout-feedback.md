# Handoff: the owner's feedback on 0.4.4-Experimental (CHG-1090)

Supersedes: none
Workspace: Dyrits/OUTLORE, branches `iterate/neutral-theme` and, stacked on it, `iterate/panel-tabs`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Answer every point of the owner's feedback of 2026-12-29 on the simpler layout in one new version, 0.4.5-Experimental. Done when both pull requests are merged and the release is published, each at the owner's yes.

## State

- Built and committed (verified with `git log`): 2dfb92fe "Add the Neutral theme, keep outlines light and show each connector's logo" and 313ee92b "Open a lore entry beside the list, widen Reserves and keep a rename's dialog honest" on `iterate/neutral-theme`; db59be2c "Offer tabs from the plus, pick a model at the composer and add right-click menus" on `iterate/panel-tabs`.
- `iterate/neutral-theme` passes on its own: full test suite (720 files, 5692 tests), typecheck of app, desktop and service, Biome (verified in a worktree of 313ee92b).
- `iterate/panel-tabs`: full suite 726 files, 5711 tests; typecheck; Biome (verified before the split, same content).
- The split in two keeps each pull request under the 100 files the reviewer bot reads.
- Proof: [documentation/verification/2026-12-29-layout-feedback.md](../../documentation/verification/2026-12-29-layout-feedback.md). C1 to C15, C22 and C23 proven; C16 (looks) awaits the owner; C17 to C21 unproven (no check drives them). No claim failed.
- Review findings left open: `vi.mock` in `apps/app/test/shell/stage/stage.test.ts` (follows `questActions.test.ts`, against the conventions); a few files over 256 lines; duplicated menu and row code; the Lore panel does not move focus on open or close.
- Not tried: a real harness, a packaged app, a screen reader, Android.

## Decisions

- The owner chose the look "like a browser": a flat sidebar around island panels, neutral colors, light outlines (card, 2026-12-29).
- A model picked at the composer is the sole Companion, with no backup (the owner's words).
- Companions are a page of the sidebar and left the wide Workshop.
- Neutral is the default: a Realm on Iskios or One moves to it (migration `0090_neutral_theme`); never edit that migration.
- DeepWiki shows Devin's mark, no logo of its own having been found.

## Next

1. Take each pull request through `check` and the review bot, `iterate/neutral-theme` first; a fix on it is merged up into `iterate/panel-tabs`.
2. Show the owner a picture of the Companions page and ask before merging (asked for on 2026-12-29).
3. Merge the first into `main`, retarget the second to `main`, merge `main` in, and merge it.
4. Ask before releasing 0.4.5-Experimental.

## Open questions

- Does the owner like the looks (C16)? The owner answers.
- The questions of the 0.4.4 handoff about an Outpost reopening its last quest and the panel's quest list stand unanswered.

## Sources

- [Changelog](../../documentation/changelog/0.4.5-Experimental.md)
- [Proof](../../documentation/verification/2026-12-29-layout-feedback.md)
- [Realm workspaces specification](../../documentation/capabilities/realm-workspaces/specifications.md)
