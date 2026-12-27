# Handoff: the interface redesign, batch 6, first part

Supersedes: `2026-12-25-1655-interface-redesign-tabs.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-inbox`, stacked on `iterate/redesign-tabs`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 5 are pull requests 81 to 86, stacked, open, not merged (verified, GitHub API, 2026-12-25).
- The first part of batch 6 (CHG-1071), the Inbox and Quick open, is committed as "Say more at a glance in the Inbox and Quick open (CHG-1071)", 093a976 (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-tabs` (assumed).
- The full suite (706 files, 5673 tests), `bun run typecheck` and the desktop build passed on its tree, and two tests added after that run passed alone (verified on 2026-12-25).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-inbox-search.md), not proven: the highlight kept in an open Quick open was not observed, the look awaits the owner, and no Android device or packaged app was run.
- Review: one fresh reviewer, two axes; findings fixed. The reviewer was not asked a second time.
- CodeRabbit reviewed pull request 84 on 2026-12-25 with one unverified, unexplained note on `outpostTreeRows.tsx`; nothing to change. Pull request 85's review is addressed. Pull request 86 has not been asked for its review yet (verified, GitHub API).

## Decisions

- An Inbox row carries the start of its words from the host, as an optional field, so hosts and apps of different releases still understand each other.
- Unread rows show a dot, not the thread's state mark: a row carries no state.
- Quick open lists first up to five quests of the Realm that wait or failed.
- Batch 6 is two pull requests: this one, then the new quest screen with the sidebar's New quest button.

## Next

1. Open the pull request, then request a CodeRabbit review for 86 and this one, one at a time (its free limit is about one an hour), and address them.
2. Build the second part of batch 6: the new quest screen ("What should this quest do?"), desktop and phone, and the sidebar's New quest button. Today "New quest" starts an empty quest at once (`apps/app/src/shell/useStartQuest.ts`).
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- The web tabs outside the phone's tab bar expose no selected state to assistive technology. Batch 10 of the plan.
- On a phone, a channel's own tabs are icons only but for the selected one; the Workshop's name stands twice on its first screen; the Inbox preview's header does not name its conversation. Batches 7 and 8.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81, /82, /83, /84, /85, /86
