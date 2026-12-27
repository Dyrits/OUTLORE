# Handoff: the interface redesign, batch 8 complete

Supersedes: `2026-12-26-0425-interface-redesign-connections.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-text-size`, stacked on `iterate/redesign-connections`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 8's third part are pull requests 81 to 96, stacked, open (assumed; 81 verified open on 2026-12-26).
- Pull request 86 is over CodeRabbit's limit of 100 files; a second agent reviewed it instead (owner's ask, 2026-12-26) and its findings are fixed and merged up (assumed).
- CodeRabbit has reviewed 87 to 92; their findings are fixed and merged up (assumed). Its review of 93 was asked at 04:35Z on 2026-12-26, refused by the rate limit, and asked again at 05:22Z; 94, 95 and 96 are not asked yet (verified).
- Batch 8's fourth part (CHG-1081), text size and density, is committed as "Let each device set the text size and density (CHG-1081)", 109e870 (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-connections` (assumed).
- On that work the full suite (732 files, 5815 tests), typecheck, `bun run check` at its baseline, the desktop build and 9 live checks passed (verified on 2026-12-26).
- Proof: [the verification record](../../documentation/verification/2026-12-26-redesign-text-size.md), proven but for the look, which awaits the owner.
- Review: one fresh reviewer, two axes. Fixed: the message box and the comment button did not take the text size, two lists ignored Compact, missing sentences on two types and the theme style. Kept: a window narrowed after choosing Compact stays compact, though only a wide one offers the choice. The reviewer was not asked a second time.

## Decisions

- Text size and density are kept on the device, not with the Realm: they suit a screen.
- Text size scales the themed sheets by 0.92, 1 or 1.14; terminal output, budget meters and crest initials keep their size.
- Density is offered on wide windows only, as the mockup draws it.

## Next

1. Open the pull request. Request CodeRabbit reviews one at a time (its free limit is about one an hour) for 93, 94, 95, 96, then this one, and address findings on each batch's branch, merging up.
2. Batch 9, the other pages of the plan (Lore, Reserves, Archive, New Outpost, New Realm, pairing), then batch 10 (accessibility, screenshots, release notes).
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- **Replace API key** from an account's menu has the focus problem Rename had. Batch 10.
- Rename takes the focus 80 ms after the menu closes; not checked on a phone's app.
- At 320px wide the Computer name card's Rename button passes the edge. Batch 10.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 340px wide the composer's model and permission buttons wrap onto two lines, and an unbroken preset name pushes the **Overwrite** button out. Batch 10.
- On a phone, the message box's model button opens a panel about 275px wide, where a chain row cuts the model's name to a few letters. Batch 9 or 10.
- In every `ActionMenu`, Space does not run an item and focus does not move into the list; web tabs outside the phone's tab bar expose no selected state. Batch 10.
- The Inbox preview's header does not name its conversation. Batch 9.
- No test mounts `AppScreen`, so which of the Workshop's list and sections a window draws is covered by the live checks only.
- `questActions.test.ts` (CHG-1073) replaces modules with `vi.mock`, against the conventions; `choose` in `fixtures/channelListHost.ts` shows how to use a menu without it.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /96
