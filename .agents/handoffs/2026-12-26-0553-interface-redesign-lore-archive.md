# Handoff: the interface redesign, batch 9, first part

Supersedes: `2026-12-26-0523-interface-redesign-text-size.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-pages-lore`, stacked on `iterate/redesign-text-size`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 8 are pull requests 81 to 97, stacked, open (assumed).
- Pull request 86 is over CodeRabbit's limit of 100 files; a second agent reviewed it instead (owner's ask, 2026-12-26) and its findings are fixed and merged up (assumed).
- CodeRabbit has reviewed 87 to 92; their findings are fixed and merged up (assumed). Its review of 93 was asked at 05:22Z on 2026-12-26; 94 to 97 are not asked yet (verified).
- Batch 9's first part (CHG-1082), Lore and the Archive, is committed as "Show Lore and the Archive as pages of rows (CHG-1082)", 93472d5 (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-text-size` (assumed).
- On that work the full suite (734 files, 5821 tests; one service test passed on retry), typecheck, `bun run check` at its baseline, the desktop build and 6 live checks passed (verified on 2026-12-26).
- Proof: [the verification record](../../documentation/verification/2026-12-26-redesign-lore-archive.md), proven but for the look, which awaits the owner.
- Review: one fresh reviewer, two axes. Fixed: Edit and History dropping a draft, Lore's error and gauge flush to the page's edge, the scope control overflowing a phone, "All" in a panel's scope list, dead ending actions. Left: an archived quest's row draws the state's mark without its word. The reviewer was not asked a second time.

## Decisions

- The mockup has no state filter; Lore keeps **Any state** beside the scopes, since Dormant, Archived and Deleted lore are reached through it.
- An archived quest's row says **Reopen**, the app's word, where the mockup says Restore.
- An archived Realm's row keeps its archive date: the host does not send an Outpost count for it.

## Next

1. Open the pull request. Request CodeRabbit reviews one at a time (its free limit is about one an hour) for 93 to 97, then this one, and address findings on each batch's branch, merging up.
2. Batch 9, second part: Reserves (mockups Reserves and PReserves). Third part: New Outpost, New Realm and pairing (NewOutpost, NewRealm, PPair). Then batch 10 (accessibility, screenshots, release notes).
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- **Replace API key** from an account's menu has the focus problem Rename had. Batch 10.
- Rename takes the focus 80 ms after the menu closes; not checked on a phone's app.
- At 320px wide the Computer name card's Rename button passes the edge. Batch 10.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 340px wide the composer's model and permission buttons wrap onto two lines, and an unbroken preset name pushes the **Overwrite** button out. Batch 10.
- On a phone, the message box's model button opens a panel about 275px wide, where a chain row cuts the model's name to a few letters. Batch 10.
- In every `ActionMenu`, Space does not run an item and focus does not move into the list; web tabs outside the phone's tab bar expose no selected state. Batch 10; more actions now sit in such menus.
- The Inbox preview's header does not name its conversation. Batch 10.
- No test mounts `AppScreen`, so which of the Workshop's list and sections a window draws is covered by the live checks only.
- `questActions.test.ts` (CHG-1073) and `settingsActions.test.ts` replace modules with `vi.mock`, against the conventions.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /97
