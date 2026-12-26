# Handoff: the interface redesign, batch 7, fourth part

Supersedes: `2026-12-25-2320-interface-redesign-quest-details.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-companions`, stacked on `iterate/redesign-quest-details`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 7's third part are pull requests 81 to 91, stacked, open, not merged (verified, GitHub API, 2026-12-25).
- A narrow column's header lost the title; fixed on `iterate/redesign-pages` (CHG-1073) and merged up into the two branches above it (verified, pushed).
- CodeRabbit has reviewed 87, 88 and 89; their findings are fixed. It refuses 86: 107 files, over its limit of 100. Its review of 90 was asked at 23:20Z on 2026-12-25; 91 is not asked yet.
- The fourth part of batch 7 (CHG-1076), a thread's Companions tab, is committed as "Show a thread's Companions as presets and an order of use (CHG-1076)", 620bf1f (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-quest-details` (assumed).
- The full suite (717 files, 5759 tests), then the app tests after the last fix (327 files, 2488 tests), `bun run typecheck` and the desktop build passed (verified on 2026-12-26).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-companions.md), proven but for the look, which awaits the owner. A second agent reproduced it; what changed after it was run by the author only.
- Review: one fresh reviewer, two axes, fixed and listed in the proof. The reviewer was not asked a second time.

## Decisions

- A thread's Companions tab is one column, the presets above the editor at every width, as the approved mockup shows. This replaces the two columns the owner asked for on 2026-11-28; the Workshop's panel keeps them.
- A row's remove cross and arrows are now its **⋯** menu; drag stays.
- The footer keeps **Discard**, **Save as new** and **Overwrite**, which the specification asks for, where the mockup shows one **Save as preset**.

## Next

1. Open the pull request. Request CodeRabbit reviews one at a time (its free limit is about one an hour) for 90, 91, then this one, and address findings on each batch's branch, merging up.
2. Batch 7, fifth part: the phone's Companion sheet as the mockup shows it (models, effort, permissions). Today it only reads them.
3. Batches 8 (Workshop), 9 (other pages), 10 (accessibility, screenshots, release notes).
4. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- What to do about pull request 86, too large for CodeRabbit: split it, or accept the fresh-agent review it had. The owner answers.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 340px wide the composer's model and permission buttons wrap onto two lines, and an unbroken preset name pushes the **Overwrite** button out. Batch 10 of the plan.
- In every `ActionMenu`, Space does not run an item and focus does not move into the list; web tabs outside the phone's tab bar expose no selected state. Batch 10.
- The Workshop's name stands twice on its first screen on a phone; the Inbox preview's header does not name its conversation. Batch 8.
- `questActions.test.ts` (CHG-1073) replaces modules with `vi.mock`, against the conventions; `choose` in `fixtures/channelListHost.ts` shows how to use a menu without it.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /91
