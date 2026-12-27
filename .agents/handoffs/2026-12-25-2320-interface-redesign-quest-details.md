# Handoff: the interface redesign, batch 7, third part

Supersedes: `2026-12-25-2200-interface-redesign-lists.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-quest-details`, stacked on `iterate/redesign-quest-pages`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 7's second part are pull requests 81 to 90, stacked, open, not merged (verified, GitHub API, 2026-12-25).
- CodeRabbit has reviewed 87, 88 and 89; their findings are fixed on their branches and merged up (verified, pushed). It refuses 86: 107 files, over its limit of 100.
- The third part of batch 7 (CHG-1075), the quest's page and panel, is committed as "Open a quest's page on where it stands and what it knows (CHG-1075)", 57a0c37 (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-quest-pages` (assumed).
- The full suite (715 files, 5739 tests), then the app tests after the last added checks (327 files, 2476 tests), `bun run typecheck` and the desktop build passed (verified on 2026-12-25).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-quest-details.md), proven but for the look, which awaits the owner. A second agent reproduced it; the tests and mutations added since were run by the author only.
- Review: one fresh reviewer, two axes, fixed and listed in the proof. The reviewer was not asked a second time.

## Decisions

- A plain quest's panel no longer names it: the header does. **Rename quest** is in the header's menu; a Ritual is still renamed in its panel.
- The Quest tab keeps Companions and Spending under the mockup's three groups, so that nothing shown before is lost.
- Skills and tools are one row, which counts the tools, as the mockup does.
- `quests/questPanel.tsx` is split: rows and groups in `panelRows.tsx`, an Outpost's panel in `outpostPanel.tsx`, what the rows say in `questPanelRules.ts`.

## Next

1. Open the pull request. Request CodeRabbit reviews one at a time (its free limit is about one an hour) for 90, then this one, and address findings on each batch's branch, merging up.
2. Fix the pane header in a column near 370px, on `iterate/redesign-pages` (CHG-1073), and merge up: the state overlaps Done and the title is gone.
3. Batch 7, fourth part: the Companions tab (preset cards, order of use), with the composer's buttons wrapping in a narrow column.
4. Batches 8 (Workshop), 9 (other pages), 10 (accessibility, screenshots, release notes).
5. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- What to do about pull request 86, too large for CodeRabbit: split it, or accept the fresh-agent review it had. The owner answers.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 560px wide a long title is cut short, a Companions row squeezes its model's name out, and the composer's model and permission buttons wrap onto two lines. Batch 7.
- The web tabs outside the phone's tab bar expose no selected state to assistive technology. Batch 10 of the plan.
- The Workshop's name stands twice on its first screen on a phone; the Inbox preview's header does not name its conversation. Batch 8.
- `questActions.test.ts` (CHG-1073) replaces modules with `vi.mock`, against the conventions; `choose` in `fixtures/channelListHost.ts` shows how to use a menu without it.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /90
