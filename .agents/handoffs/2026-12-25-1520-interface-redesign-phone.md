# Handoff: the interface redesign, batch 5, first part

Supersedes: `2026-12-25-1430-interface-redesign-shell.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-phone`, stacked on `iterate/redesign-shell`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 4 are pull requests 81 to 84, stacked, open, not merged (verified, GitHub API, 2026-12-25).
- Batch 5 is in two parts. The first (CHG-1069), the phone's quest screen and the approval card, is committed as "Give a phone's quest screen room for its title (CHG-1069)", 608db10 (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-shell` (assumed).
- The full suite, `bun run typecheck` and the desktop build passed on its tree (verified on 2026-12-25).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-phone-quest.md), not proven: the look awaits the owner, and no Android device or packaged app was run.
- Review: one fresh reviewer, two axes; all findings fixed but two left as they are: a sheet stays open if the thread changes from outside it, and `shell/topBar.tsx` is a little over the 256-line soft limit. The reviewer was not asked a second time.

## Decisions

- The top bar's Back does exactly what the phone's Back does (`apps/app/src/shell/usePhoneBack.ts`).
- A quest's and an errand's heading has no Realm Crest, as the mockups show; the specification says so.
- "Allow" reads "Allow once"; Always allow sits under Allow once and Deny. The mockup's "in storefront" is left to the line that already says how far it reaches.
- The growing bar and the side menu are unchanged until the second part.

## Next

1. Open the pull request, request a CodeRabbit review and address it.
2. Build the second part of batch 5: four fixed tabs (Inbox, Outposts, Quests, More) with their screens, in the mockups' `P` boards. It replaces the growing bar, its choosers and the side menu, so every function of those needs a new home, the Realm switch, pinning an Outpost and search included.
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- The web tabs expose no selected state to assistive technology (`aria-selected` is absent). Batch 10 of the plan.
- On the Companions tab with a narrow column, a model's name in the fallback order is cut to one letter. Batch 7 or 8 of the plan.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81, /82, /83, /84
