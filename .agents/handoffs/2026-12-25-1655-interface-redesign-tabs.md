# Handoff: the interface redesign, batch 5, second part

Supersedes: `2026-12-25-1520-interface-redesign-phone.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-tabs`, stacked on `iterate/redesign-phone`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 4 and the first part of batch 5 are pull requests 81 to 85, stacked, open, not merged (verified, GitHub API, 2026-12-25).
- The second part of batch 5 (CHG-1070), the phone's four tabs, is committed as "Give the phone four tabs (CHG-1070)", 1dd85df (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-phone` (assumed).
- The full suite (702 files, 5658 tests), `bun run typecheck` and the desktop build passed on its tree (verified on 2026-12-25).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-phone-tabs.md), not proven: the look awaits the owner, the room for the macOS traffic lights was not observed, and no Android device or packaged app was run.
- Review: one fresh reviewer, two axes; findings fixed. The reviewer was not asked a second time.
- CodeRabbit refused pull requests 84 and 85 on its rate limit; 84 was asked again on 2026-12-25 (verified, GitHub API). 85 still needs a new request.

## Decisions

- The phone has four fixed tabs, each opening its first screen; the growing bar, its sheets and the side menu are gone. [Conversation panes](../../documentation/capabilities/conversation-panes/specifications.md#the-phones-tabs).
- A quest goes back to the list it was opened from (Inbox, Quests, Archive), else to its Outpost's channel.
- A quest opens on the errand last on show in it, except from an Inbox row that names the quest.
- Search on a phone opens from the Inbox only; there is no list of running errands.

## Next

1. Open the pull request, request a CodeRabbit review and address it; then ask again for 85.
2. Build batch 6 of the plan: the Inbox, new quest and search. The phone's Quick open lists its actions in a short box and shows keyboard shortcuts.
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- The web tabs outside the phone's tab bar expose no selected state to assistive technology. Batch 10 of the plan.
- On a phone, a channel's own tabs are icons only but for the selected one; the Workshop's name stands twice on its first screen. Batches 7 and 8.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81, /82, /83, /84, /85
