# Verification: Look and feel as tiles and rows (CHG-1079)

Verdict: proven, but for the look, which awaits the owner. Starting commit: `ad4ce91`.

The [redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 8, and the approved mockups of **Look and feel**: themes as tiles, preferences as rows, the Islands settings behind **Adjust**, and on a phone only the theme, light or dark, and replies.

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The themes are tiles, five across on a wide window and three on a 400px phone; pressing one takes it and marks it | mockup | proven |
| C2 | Light or dark, the sidebar, its edge, the Realm switcher and replies are rows, each with its control; choosing applies as before | mockup, existing behaviour | proven |
| C3 | **Adjust** shows the layout and, in Islands, canvas, gap, radius and lift; they apply as before | plan | proven |
| C4 | The replies switch, moved from Quest upkeep, still saves | existing behaviour | proven |
| C5 | A window without a sidebar leaves out the sidebar, switcher and frame settings | mockup | proven |
| C6 | The look of the tiles, rows and the restyled segmented controls, everywhere | mockup | awaiting human judgment |

Not built: the mockup's **Text size** and **Density**, which no setting stands behind yet; they are a later part of batch 8.

## Evidence

- **Live**, desktop app with demo data at 1440×900 and 400×860: [live-checks.py](2026-12-26-redesign-look-and-feel/live-checks.py), 5 checks, all pass on the end state. [Picture](2026-12-26-redesign-look-and-feel/look.jpg).
- **Shown able to fail**, live, on the starting commit: the first, second, third and fifth fail there; the fourth passes, the switch being old behaviour.
- **Tests**: `lookSection.test.ts`, `themeColumns.test.ts`, `themePreviews.test.ts`, `realmAppearanceRows.test.ts`; [9 mutations](2026-12-26-redesign-look-and-feel/mutations.py), each broken alone in a scratch worktree, all caught. The sidebar, edge and switcher rows and the Islands rows are drawn by the same controls as before, and no new test presses them. The same tiles stand in **Create a Realm** and a Realm's own card; only `realmAppearanceRows.test.ts` covers them there.

## Regressions

| Check | Command | Result |
| --- | --- | --- |
| Full suite | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 727 files, 5795 tests pass; 5 files and 64 tests skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | baseline: 6 warnings, 1 info |
| Desktop build | `bun run build` in `apps/desktop` | pass |

## Reproduction

A fresh agent, from this record alone: live checks 5/5 on the end state and four failing on `ad4ce91`, the 9 mutations, the four test files, types and lint all matched; it did not rerun the full suite or the build. It also pressed every sidebar, switcher and Islands option in the running app (each applied and reverted) and the arrow keys on light or dark. It found the chosen segment's ring under 3:1 in most looks; the ring now takes `textMuted`, at least 4.5:1 against the track and the card in all 22 looks (computed by the author).

## Review

One fresh reviewer, standards and specification, no setting or behaviour lost. Fixed: the segmented track was invisible on cards in 12 of 22 looks, so it takes `controlActive`; the light or dark control was named **Appearance** while showing **Light or dark**; duplicated Look options; a `Toggle` imported past `ui/controls`; comments naming the removed Look card; a changelog link to this record before it existed. The reviewer was not asked a second time.

## Files

Under `apps/app/src`: `settings/lookSection.tsx` (replaces `lookCard.tsx`), `settings/settingsRows.tsx`, `settings/islandRows.tsx`, `settings/settings.tsx`, `realms/appearance/themeGalleryRows.tsx`, `themeColumns.ts`, `themePreviews.ts`, `realmAppearanceRows.tsx`, `ui/pickers.tsx`, `realms/appearance/index.ts`, and comments in three files; the tests; the conversation-panes specification and the changelog.

## After CodeRabbit's review of pull request 95

The live check assumed the demo's starting settings: a theme other than Tide, light by default, and the Islands layout.
It now sets the state each check starts from and puts back what it found, in `finally`.

Shown able to fail: with the demo set to Tide, Dark and the flat layout, the earlier script passed 2 of 5 and left the
settings at Tide, System and Flat; the fixed one passed 5 of 5 and left Tide, Dark and Flat, as it found them.

CodeRabbit also proposed kebab-case names for the new files. Not taken: the files around them are camelCase.
