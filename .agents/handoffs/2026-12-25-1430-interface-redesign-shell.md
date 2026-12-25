# Handoff: the interface redesign, batch 4

Supersedes: `2026-12-25-1353-interface-redesign-conversation.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-shell`, stacked on `iterate/redesign-conversation`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 3 are pull requests 81, 82 and 83, stacked, open, not merged; their CodeRabbit reviews are addressed and resolved (verified, GitHub API, 2026-12-25).
- Batch 4 (CHG-1067), the sidebar, is committed as "Name the sidebar's pages and show each quest's age (CHG-1067)", a152600, with the batch 3 review fixes merged in after it (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-conversation` (assumed).
- The full test suite passed on a152600's tree, and `bun run typecheck` and the app's tests pass on the merged tree (verified on 2026-12-25).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-sidebar.md), not proven: the look awaits the owner, and no Android device or packaged app was run.
- Review: one fresh reviewer, two axes. The selected row's contrast, a page row staying marked, stale ages, the announced selection, the Android trail, the plan and specification wording and the recorded approval are fixed. Left: `App.tsx` and `wideShell.tsx` are a little over the 256-line soft limit. The reviewer was not asked a second time.

## Decisions

- The owner approved building the screens as the mockups show them (CHG-1068).
- New quest in the sidebar waits for batch 6, which designs its screen; panel headers and columns moved to batch 7.
- Outlore is a theme beside the ten classic ones, chosen by hand; `defaultRealmTheme` stays Iskios.
- A theme's typeface is filled into style entries that give a `fontSize` (`apps/app/src/foundation/typeface.ts`).
- The page rows stand down while a quest is on show (`apps/app/src/shell/wideShell.tsx`).

## Next

1. Open the pull request of batch 4, request a CodeRabbit review and address it.
2. Start batch 5 of the plan (the phone) without waiting for the merges.
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- The web tabs expose no selected state to assistive technology (`aria-selected` is absent). Batch 10 of the plan.
- On the Companions tab with a narrow column, a model's name in the fallback order is cut to one letter. Batch 7 or 8 of the plan.
- A phone's quest header draws its buttons over the title. Batch 5 of the plan.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81, /82, /83
