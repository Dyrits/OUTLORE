# Proof: the sidebar's tree rows share one row

- **Verdict:** not proven overall: what a test can decide is proven; that the rows look as before was not seen, and no live app was run.
- **Work:** `77c2729`..the commit that last changes this record, on `iterate/sidebar-tree-rows`
- **Agreement:** CHG-1034 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md); the owner's card of 2026-12-20 (one TreeRow, look unchanged)
- **Environment:** Linux cloud container, plain Node 22 (not Electron), react-native-web static markup
- **Date:** 2026-12-20

## Claims

| # | Claim | Check | Verdict |
| --- | --- | --- | --- |
| C1 | A row with a fold and a menu draws three buttons side by side, none inside another, in reading order | `treeRow.test.ts` "draws its own button, its fold and its menu" | proven (the fold's `aria-expanded` was inverted and the fold tests failed) |
| C2 | A row with no fold place and no menu is one button | `treeRow.test.ts` "is a single button" | proven (the condition was loosened to `fold === null` and the tests failed) |
| C3 | A fold with nothing to fold keeps an empty place and offers no button | `treeRow.test.ts` "keeps an empty place" | proven (the check was replaced and the test failed) |
| C4 | The fold is named Expand or Collapse and tells the web its state; so does the menu | `treeRow.test.ts` | proven for the fold; the menu's state is caught only through the mutation of C2 |
| C5 | The mark stands before the title and the trailing mark after it | `treeRow.test.ts` | unproven: no mutation was applied |
| C6 | Heading, Borderlands, quest and errand rows keep the sizes, glyphs and colors they had | the diff read against the removed styles; `treeRowRules` values | awaiting human judgment |
| C7 | The four callers pass the same labels as before (`Expand <name>`, `Expand errands of <title>`, `<name> actions`, `Move <title>`) | typecheck; the labels read in the diff; no test draws the tree | unproven |

## Evidence

- `node node_modules/vitest/vitest.mjs run apps/app`: 292 files, 2,276 tests passed, 4 skipped.
- `bunx tsc --noEmit` in `apps/app` and `npx biome check apps/app` pass (one info that was there before).
- `packages/service` tests do not run in the cloud (SQLite error under plain Node; the package is unchanged).
- Mutations ran in the checkout and were undone (the file matched its backup afterwards).

## For the owner

1. Look at the sidebar's tree on a running window in a few themes: headings, Borderlands, quests with and without errands, errands; hover, selected, the fold and the menu.
