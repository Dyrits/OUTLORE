# Handoff: the interface redesign, batch 9, New Outpost, New Realm and pairing

Supersedes: `2026-12-26-0654-interface-redesign-reserves.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-dialogs`, stacked on `iterate/redesign-reserves`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 8 are pull requests 81 to 97, and batch 9's Lore and Archive is 98 and Reserves is 99, all stacked and open (verified on 2026-12-26).
- Pull request 86 is over CodeRabbit's limit of 100 files; a second agent reviewed it instead (owner's ask) and its findings are fixed and merged up (assumed).
- CodeRabbit has reviewed 87 to 93; its findings are fixed and merged up to `iterate/redesign-pages-lore` (assumed). 94 was asked at 06:55Z on 2026-12-26; 95 to 99 are not asked yet (assumed).
- The last part of batch 9 (CHG-1084) is committed as "Restyle New Outpost, New Realm and pairing (CHG-1084)", 94a7299 (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-reserves` (assumed).
- On that work: full suite 739 files, 5858 tests, typecheck, lint at its baseline, desktop build, 9 live checks, 18 of 18 mutations (verified on 2026-12-26).
- Proof: [the verification record](../../documentation/verification/2026-12-26-redesign-dialogs.md), proven but for the look and the phone app, which await the owner.

## Decisions

- A Git URL and a GitHub `owner/repo` share one field: what reads as `owner/repo` is GitHub, anything else a URL.
- New Outpost keeps the name field and pairing keeps the device's name, which the mockups leave out.
- New Realm keeps theme and Look, folded, which its mockup leaves out.
- The pairing text adds "turn on Allow paired devices" to the mockup's.

## Next

1. Open the pull request. Request CodeRabbit reviews one at a time (its free limit is about one an hour) for 95 to 99, then this one, after addressing 94's; address findings on each batch's branch, merging up.
2. Batch 10: accessibility check (the open questions marked Batch 10), screenshots including the README's phone picture, release notes.
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- **Replace API key** from an account's menu has the focus problem Rename had. Batch 10.
- Rename takes the focus 80 ms after the menu closes; not checked on a phone's app.
- At 320px wide the Computer name card's Rename button passes the edge. Batch 10.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 340px wide the composer's model and permission buttons wrap onto two lines, and an unbroken preset name pushes the **Overwrite** button out. Batch 10.
- On a phone, the message box's model button opens a panel about 275px wide, where a chain row cuts the model's name to a few letters. Batch 10.
- In every `ActionMenu`, Space does not run an item and focus does not move into the list; web tabs outside the phone's tab bar expose no selected state. Batch 10.
- The Inbox preview's header does not name its conversation. Batch 10.
- An effort sent from the phone's Companion sheet carries the whole runner, so it can undo a change made elsewhere that the phone has not heard of; needs a change to the host's contract.
- Pairing again from an unreachable host's screen has no way back, as before this batch.
- No test mounts `AppScreen`.
- `questActions.test.ts` (CHG-1073), `settingsActions.test.ts` and the dialog tests replace modules with `vi.mock`, against the conventions.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /99
