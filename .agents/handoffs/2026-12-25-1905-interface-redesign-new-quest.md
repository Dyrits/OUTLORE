# Handoff: the interface redesign, batch 6, second part

Supersedes: `2026-12-25-1745-interface-redesign-inbox.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-new-quest`, stacked on `iterate/redesign-inbox`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 5 and the first part of batch 6 are pull requests 81 to 87, stacked, open, not merged (verified, GitHub API, 2026-12-25).
- The second part of batch 6 (CHG-1072), the new quest screen and the sidebar's New quest button, is committed as "Open a new quest on what it can do (CHG-1072)", 2c6762f (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-inbox` (assumed).
- The full suite (709 files, 5694 tests), then the app tests after one more test file (320 files, 2429 tests), `bun run typecheck` and the desktop build passed (verified on 2026-12-25).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-new-quest.md), proven but for the look, which awaits the owner. A second agent reproduced it and found the live checks weak; the stricter checks were rerun by the author only.
- Review: one fresh reviewer, two axes; findings fixed but the two named in the proof. The reviewer was not asked a second time.

## Decisions

- New quest still starts an empty quest at once; the screen is what an unstarted quest's pane shows, not a form before it.
- The sidebar's button starts in the open quest's Outpost, else the Outpost on show, else the Borderlands.
- Only the tiers the owner has set show as cards.
- The message box asks "Describe the goal" and names no marks, which wrap in a narrow column.

## Next

1. Open the pull request, then request a CodeRabbit review for the pull requests that have none (86, 87, this one), one at a time (its free limit is about one an hour), and address them on each batch's branch, merging up.
2. Batch 7 of the plan: the quest and Outpost pages, panel headers and columns.
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- In a narrow quest column the composer's model and permission buttons wrap onto two lines. Batch 7.
- The web tabs outside the phone's tab bar expose no selected state to assistive technology. Batch 10 of the plan.
- On a phone, a channel's own tabs are icons only but for the selected one; the Workshop's name stands twice on its first screen; the Inbox preview's header does not name its conversation. Batches 7 and 8.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /87
