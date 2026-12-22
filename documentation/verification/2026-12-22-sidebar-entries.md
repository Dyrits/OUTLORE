# Proof: the sidebar's entries and section titles share one anatomy

- **Verdict:** not proven overall: the markup is shown unchanged and the parts are tested; the look was not seen on a live app.
- **Work:** the commit that adds this record, on `iterate/sidebar-entries`, against `e289d35`
- **Agreement:** CHG-1039 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md); audit P5 in the [backlog](../backlog.md)
- **Environment:** Linux cloud container, react-native-web static markup
- **Date:** 2026-12-22

## Claims

| # | Claim | Check | Verdict |
| --- | --- | --- | --- |
| C1 | The activity cards (empty, hot, selected, with and without errand count), the Inbox line (empty, waiting, selected) and the spaced title are drawn as before, at rest and hovered | A temporary test drew them before and after and compared the markup with class order set aside: identical, except that the Inbox line's selected and hover colors are now a class in place of an inline style, with the same rgba values read from the style sheet | observed once; its test was not kept |
| C2 | An entry is one button holding mark, title, meta and trailing part in that order; a line draws no meta | `sidebarEntry.test.ts`; dropping the trailing part and dropping the meta failed it | proven |
| C3 | A hot card and a selected entry look unlike a resting one, and each badge tone differs | `sidebarEntry.test.ts`; dropping the hot style, the selected style and a tone failed it | proven |
| C4 | A title is set apart only in the phone's menu | `sidebarEntry.test.ts`; dropping the spacing failed it | proven |
| C5 | A card still tells Android whether it is selected | the prop read in the diff; web markup drops it, before as after | unproven |
| C6 | The sidebar looks right | none | awaiting human judgment |
| C7 | On the web the selected card is announced as current, and no other (added after review) | `sidebarEntry.test.ts`; with the earlier `accessibilityState` binding it failed | proven |

## Evidence

- `node node_modules/vitest/vitest.mjs run apps/app`: 295 files, 2,295 tests passed, 4 skipped.
- `bunx tsc --noEmit` in `apps/app` passes; `npx biome check apps/app` reports one info that was there before.
- Mutations ran in a separate worktree of the end state.
- Reproduced: a second run of the `apps/app` suite, typecheck and Biome after the last edit gave the same result. C1's temporary test was not run a second time.
- `packages/service` is unchanged by this work.
- Not covered: the pressed state, and the phone itself.
- After CodeRabbit's review: `apps/app` suite 295 files, 2,296 passed, 4 skipped; typecheck and Biome unchanged. The card now uses the same web and native selection props as the panel list's rows.

## For the owner

1. Look at the wide sidebar and the phone's side menu on a running app, in a few themes.
