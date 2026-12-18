# Proof: the quest toolbar, the Chronicler screen, Lore and the Inbox

- **Verdict:** not proven overall: what a test can decide is proven by tests; how it looks and feels was not seen, and no live app was run.
- **Work:** `701564b4` (0.4.1-Experimental)..the commit that last changes this record, on `iterate/quest-panel-toolbar`
- **Agreement:** CHG-1026 to CHG-1030 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md)
- **Environment:** Linux cloud container, plain Node 22 (not Electron), react-native-web and fake hosts
- **Date:** 2026-12-16

## Claims

| # | Claim | Check | Verdict |
| --- | --- | --- | --- |
| C1 | The top bar draws Equal widths and no errands button | `columnHostResizing.test.ts` | proven |
| C2 | Closing the errand panel with no notch standing leaves the focus on the channel | `columnFocus.test.ts` | proven |
| C3 | The quest list draws the search field, then the filter, then a labelled New quest icon, and no card | `questColumn.test.ts` | proven |
| C4 | The bottom bar has no Chronicler button, the place does not exist, and a saved one resumes at Home | `realmSidebar.test.ts`, `placeCatalog.test.ts`, `location.test.ts` | proven |
| C5 | A lore row's meta line, details and search are as agreed | `loreRows.test.ts` | proven |
| C6 | The Lore page draws the toolbar in order, the composer closed, rows closed with no action shown | `loreScreen.test.ts` | proven |
| C7 | Opening a row, Edit, Pin, Delete and History work as before | none: the actions are unchanged code moved into the opened row | unproven |
| C8 | A row's key and the selection follow the rules, and the mailbox starts at 1000 px | `inboxRules.test.ts` | proven |
| C9 | A wide window draws the list and an empty preview; a narrow one only the list | `inboxPage.test.ts` | proven |
| C10 | The preview draws a quest's and an errand's conversation with Open | `inboxPreview.test.ts` | proven for quest and errand; the channel preview and a reply sent from it unproven |

## Evidence

- `node node_modules/vitest/vitest.mjs run apps packages/contracts packages/controller packages/channel packages/relay`: 355 files, 2,797 tests passed, 7 skipped.
- `bun run typecheck` and `bun run check` pass (the 6 Biome warnings were there before).
- `packages/service` tests do not run here: every one fails with an SQLite error under plain Node in this container (that package is unchanged by this work). They run on the owner's machine and in CI.
- No breakage was applied to show each test can fail (unlike the earlier proofs); the first tests written failed before their code (C3, C8, C9, and the focus and top bar tests) and C5, C6 and C10 were written after it.

## For the owner

1. Look at the quest toolbar, the Lore page and the Inbox on a running window, in a few themes, wide and narrow.
2. Reply from the Inbox preview, and open an Outpost's channel from it.
3. Decide whether the Chronicler removal should also take the channel conversations and the service's global thread.
