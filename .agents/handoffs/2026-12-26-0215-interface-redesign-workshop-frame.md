# Handoff: the interface redesign, batch 8, first part

Supersedes: `2026-12-26-0120-interface-redesign-phone-companion.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-workshop`, stacked on `iterate/redesign-phone-companion`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 7 are pull requests 81 to 93, stacked, open, not merged (assumed).
- CodeRabbit has reviewed 87 to 90; their findings are fixed, the last on 90 merged up through 93. It refuses 86: 107 files, over its limit of 100. Its review of 91 was asked at 01:30Z on 2026-12-26; 92 and 93 are not asked yet (assumed).
- The first part of batch 8 (CHG-1078), the Workshop's menu, cards and narrow list, is committed as "Give the Workshop a plain menu, plain cards and a list of sections on the phone (CHG-1078)", 3e48f4c (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-phone-companion` (assumed).
- The full suite (721 files, 5783 tests) and the desktop build passed, then, after the tests added from the proof's reproduction, `apps/app/test` (332 files, 2513 tests), `bun run typecheck` and `bun run check` at its baseline (verified on 2026-12-26).
- Proof: [the verification record](../../documentation/verification/2026-12-26-redesign-workshop-frame.md), proven but for the look, which awaits the owner. A second agent reproduced it; what changed after it was run by the author only.
- Review: one fresh reviewer, two axes, fixed and listed in the proof. The reviewer was not asked a second time.

## Decisions

- The mockup's menu has a **Permissions** section and no **Reserves**. Permissions stay inside **Companions** (the owner's earlier choice, CHG-0819), and **Reserves** stays in the wide menu; on a phone it is left to **More**.
- A wide window keeps the menu beside the section; only a narrow one has the list, and Back returns to it.
- A paired phone says nothing about remote access being on: the host refuses it that read.

## Next

1. Open the pull request. Request CodeRabbit reviews one at a time (its free limit is about one an hour) for 91, 92, 93, then this one, and address findings on each batch's branch, merging up.
2. Batch 8, second part: Look and feel as in the mockups (theme tiles, card rows with segmented controls, the window frame row). Third: Providers, Connectors, Remote access. Then 9 (other pages) and 10 (accessibility, screenshots, release notes).
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- What to do about pull request 86, too large for CodeRabbit: split it, or accept the fresh-agent review it had. The owner answers.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 340px wide the composer's model and permission buttons wrap onto two lines, and an unbroken preset name pushes the **Overwrite** button out. Batch 10 of the plan.
- On a phone, the message box's model button opens a panel about 275px wide, where a chain row cuts the model's name to a few letters. Batch 9 or 10.
- In every `ActionMenu`, Space does not run an item and focus does not move into the list; web tabs outside the phone's tab bar expose no selected state. Batch 10.
- The Inbox preview's header does not name its conversation. Batch 9.
- No test mounts `AppScreen`, so which of the Workshop's list and sections a window draws is covered by the live checks only.
- `questActions.test.ts` (CHG-1073) replaces modules with `vi.mock`, against the conventions; `choose` in `fixtures/channelListHost.ts` shows how to use a menu without it.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /93
