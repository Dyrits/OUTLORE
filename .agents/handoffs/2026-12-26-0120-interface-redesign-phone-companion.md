# Handoff: the interface redesign, batch 7, fifth part

Supersedes: `2026-12-26-0042-interface-redesign-companions.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-phone-companion`, stacked on `iterate/redesign-companions`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 7's fourth part are pull requests 81 to 92, stacked, open, not merged (assumed).
- CodeRabbit has reviewed 87, 88 and 89; their findings are fixed. It refuses 86: 107 files, over its limit of 100. Its review of 90 was asked again at 00:45Z on 2026-12-26; 91 and 92 are not asked yet (assumed).
- The fifth part of batch 7 (CHG-1077), the phone's Companion sheet, is committed as "Choose the model, effort and permissions on the phone's Companion sheet (CHG-1077)", 9a188e5 (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-companions` (assumed).
- The full suite (719 files, 5772 tests), then the sheet's tests after the last one added (14), `bun run typecheck` and the desktop build passed (verified on 2026-12-26).
- Proof: [the verification record](../../documentation/verification/2026-12-26-redesign-phone-companion.md), proven but for the look, which awaits the owner. A second agent reproduced it; what changed after it was run by the author only.
- Review: one fresh reviewer, two axes, fixed and listed in the proof. The reviewer was not asked a second time.

## Decisions

- The sheet lists the models of the thread's harness and account, then the backups elsewhere. Other providers and presets stay on the message box's model button, which the sheet says.
- Pressing what is already chosen sends nothing, so an inherited permission mode stays inherited.
- The context used left the sheet: **Details** shows it.
- Plan limits show only when the account reports them.

## Next

1. Open the pull request. Request CodeRabbit reviews one at a time (its free limit is about one an hour) for 90, 91, 92, then this one, and address findings on each batch's branch, merging up.
2. Batch 8: Workshop. Then 9 (other pages) and 10 (accessibility, screenshots, release notes).
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- What to do about pull request 86, too large for CodeRabbit: split it, or accept the fresh-agent review it had. The owner answers.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 340px wide the composer's model and permission buttons wrap onto two lines, and an unbroken preset name pushes the **Overwrite** button out. Batch 10 of the plan.
- On a phone, the message box's model button opens a panel about 275px wide, where a chain row cuts the model's name to a few letters. Batch 9 or 10.
- In every `ActionMenu`, Space does not run an item and focus does not move into the list; web tabs outside the phone's tab bar expose no selected state. Batch 10.
- The Workshop's name stands twice on its first screen on a phone; the Inbox preview's header does not name its conversation. Batch 8.
- `questActions.test.ts` (CHG-1073) replaces modules with `vi.mock`, against the conventions; `choose` in `fixtures/channelListHost.ts` shows how to use a menu without it.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /92
