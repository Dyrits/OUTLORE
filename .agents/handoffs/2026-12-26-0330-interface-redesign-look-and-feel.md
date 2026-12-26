# Handoff: the interface redesign, batch 8, second part

Supersedes: `2026-12-26-0215-interface-redesign-workshop-frame.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-appearance`, stacked on `iterate/redesign-workshop`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 8's first part are pull requests 81 to 94, stacked, open, not merged (assumed).
- Pull request 86 is over CodeRabbit's limit of 100 files; on the owner's ask (2026-12-26) a second agent reviewed it instead. Its seven findings are fixed on `iterate/redesign-tabs` and merged up through `iterate/redesign-workshop`, the README's phone picture excepted (verified, `git ls-remote` and the full suite at the top).
- CodeRabbit has reviewed 87 to 90; their findings are fixed. Its review of 91 was asked again at 02:17Z on 2026-12-26; 92, 93 and 94 are not asked yet (assumed).
- The second part of batch 8 (CHG-1079), Look and feel, is committed as "Show Look and feel as theme tiles and rows (CHG-1079)", 6c58fda (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-workshop` (assumed).
- The full suite (727 files, 5795 tests) and the desktop build passed, then, after a one-line change to the chosen segment's ring, `apps/app/test` (337 files, 2524 tests), `bun run typecheck`, `bun run check` at its baseline and the 5 live checks (verified on 2026-12-26).
- Proof: [the verification record](../../documentation/verification/2026-12-26-redesign-look-and-feel.md), proven but for the look, which awaits the owner.
- Review: one fresh reviewer, two axes, fixed and listed in the proof. The reviewer was not asked a second time.

## Decisions

- The mockup's **Text size** and **Density** have no setting behind them; they are built as batch 8's fourth part, not faked.
- A window without a sidebar leaves out the sidebar, Realm switcher and window frame settings.
- Segmented controls everywhere are a track with the chosen option raised, ringed in the muted text color so the choice stays readable in every theme.

## Next

1. Open the pull request. Request CodeRabbit reviews one at a time (its free limit is about one an hour) for 91, 92, 93, 94, then this one, and address findings on each batch's branch, merging up.
2. Batch 8, third part: Providers, Connectors, Remote access as in the mockups. Fourth: text size and density. Then 9 (other pages) and 10 (accessibility, screenshots, release notes).
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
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
- [The second review of pull request 86](../../documentation/verification/2026-12-26-redesign-phone-tabs-review.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /94
