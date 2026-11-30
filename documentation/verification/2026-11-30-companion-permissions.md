# Proof: Permissions are part of the Workshop's Companions section

- **Verdict:** not proven (the menu, the initial section and the card's behavior are proven; how it looks and reads awaits the owner)
- **Work:** branch `mission/companion-permissions-settings-b2049030`, `3f552a22` on `9e2640bf` plus the wrap-up refactor (`sandboxNoteOf`)
- **Agreement:** the owner's request (2026-11-30: "Permissions should be in the Companions tab, part of the companion configuration. Could be global, or configured individually per model/companion. Let's make it global for now."), CHG-0819, the Permission modes and Permissions page paragraphs of [action-approval specifications](../capabilities/action-approval/specifications.md)
- **Environment:** macOS 27.2, Vitest 5 of `apps/app`; no window, simulator or browser was started
- **Date:** 2026-11-30

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The Workshop's menu lists no Permissions section and still lists Companions | request | proven |
| C2 | The Workshop opens at Look and feel on every start and returns there when the owner leaves it | request, CHG-0819 | proven |
| C3 | The Companions section's Permissions card offers the four modes, shows the chosen one with its meaning and its scope, and changes the one global default through its `onChange` | request | proven (the card; its place in the section is typechecked, not rendered) |
| C4 | A row of the card opens the standing permissions and history, which the Permissions page still holds | request, point 2 | proven for the row; the page's lists are unchanged code |
| C5 | The sandbox's problem shows only at Auto and Full access, worded as the page worded it (`sandboxNoteOf`) | the page's earlier behavior | proven |
| C6 | No setting, contract or migration changed | request | proven by `git diff --stat` (no change under `packages/contracts` or a migration) |
| C7 | The card's look in the light and dark themes, on the desktop and a phone | request | awaiting human judgment |

## Evidence

### C1 to C5

- **Check:** `cd apps/app && bunx vitest run test/settings test/shell` (the new `permissionModeCard.test.ts`, six tests; two changed tests in `settingsSections.test.ts`; two new in `location.test.ts`).
- **Shown able to fail:** the source change was reverted (the two new files moved aside) and the three files run: four tests failed (`lists no Permissions section…`, `is the first section of the menu…`, `opens the Workshop at its first section…`, `returns the Workshop to its first section…`) and `permissionModeCard.test.ts` failed to load for the missing card; the change was restored from a patch and `git status` matched.
- **Result:** with the change, all pass; the surrounding `test/settings`, `test/shell`, `test/conversation`, `test/editors` ran 554 tests passed, with `test/editors/presetChooser.test.ts` failing to parse (react-native's Flow source), as it does in the main checkout without this work.

### Mutations of the end state (wrap-up, in this worktree with files restored from copies)

| Mutation | Tests that failed |
| --- | --- |
| `sandboxNoteOf` returns the problem at the other modes | `shows what the sandbox lacks only at the modes that lean on it`, `says nothing at the modes that never lean on the sandbox…` |
| the card's `onChange` replaced by a no-op | `changes the default mode when another mode is chosen` |
| the row's `onPress` replaced by a no-op | `opens the standing permissions and the answer history from a row of its own` |
| the `permissions` section put back in `settingsSections` | `lists no Permissions section…`, `is the first section of the menu…` |

After each mutation the file was restored from its copy and `git diff --stat` matched.

### Reproduction

`cd apps/app && bunx vitest run test/settings test/shell` rerun from a clean shell by the same author: 33 files, 303 tests passed. No fresh-context reader was available. The commit hook then ran Biome, the workspace typecheck and the related tests.

### Choice made for point 2

The standing permissions and the history stay on the existing Permissions page, reached from a row of the Permissions card, so the mode picker is inline in Companions and the two lists (which grow without bound) stay one tap away; showing them inline would have made the Companions section very long, especially on a phone.

## Not checked

- The card in a desktop window in the light and dark themes and on a phone (its place under the Presets card, wrapping at narrow widths, the phone's "Let threads use this phone" card now beneath it).
- That choosing a mode in the card changes a running service's setting: the card calls the same `ChangeSettings` request the page used, but no service ran.
- No component test renders `SettingsScreen` as a whole (no React test renderer is installed; static markup runs no effects, so the settings never load). That the Permissions card sits in the Companions section rests on the typecheck and the diff of `settings.tsx`, and on the owner's look.
