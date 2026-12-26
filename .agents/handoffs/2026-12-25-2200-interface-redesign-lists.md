# Handoff: the interface redesign, batch 7, second part

Supersedes: `2026-12-25-2015-interface-redesign-headers.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-quest-pages`, stacked on `iterate/redesign-pages`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 7's first part are pull requests 81 to 89, stacked, open, not merged (verified, GitHub API, 2026-12-25).
- The second part of batch 7 (CHG-1074), an Outpost's quest and Rituals lists, is committed as "List an Outpost's quests and Rituals as grouped rows (CHG-1074)", 37ce650 (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-pages` (assumed).
- The full suite (714 files, 5726 tests), then the app tests after the last added checks (324 files, 2462 tests), `bun run typecheck` and the desktop build passed (verified on 2026-12-25).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-quest-pages.md), proven but for the look, which awaits the owner. A second agent reproduced it and found the tests weak; the five added tests and fifteen added mutations were run by the author only.
- Review: one fresh reviewer, two axes, 22 findings, fixed and listed in the proof. The reviewer was not asked a second time.
- CodeRabbit refuses pull request 86: 107 files, over its limit of 100 (verified, its reply).

## Decisions

- The Quests tab is back on wide windows, beside the sidebar's tree, as the approved mockup shows. This reverses task 09 of realm workspaces.
- The groups are four (Needs you, Underway, Resting, Fulfilled), on the phone too, where the last read Done.
- A list's headings and rows are siblings under one parent (`groupedList.tsx`), so a row that changes group stays mounted.
- A healthy Ritual's row draws the ring; in the sidebar a Ritual keeps the crescent.

## Next

1. Open the pull request. Request CodeRabbit reviews one at a time (its free limit is about one an hour) for 88, 89, then this one, and address findings on each batch's branch, merging up.
2. Batch 7, third part: quest details (Briefing, what the quest knows, context used) and Companions (preset cards, order of use).
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- What to do about pull request 86, too large for CodeRabbit: split it, or accept the fresh-agent review it had. The owner answers.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 560px wide a long title is cut short, a Companions row squeezes its model's name out, and the composer's model and permission buttons wrap onto two lines. Batch 7.
- The web tabs outside the phone's tab bar expose no selected state to assistive technology. Batch 10 of the plan.
- The Workshop's name stands twice on its first screen on a phone; the Inbox preview's header does not name its conversation. Batches 7 and 8.
- `questActions.test.ts` (CHG-1073) replaces modules with `vi.mock`, against the conventions; `choose` in `fixtures/channelListHost.ts` shows how to use a menu without it.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /89
