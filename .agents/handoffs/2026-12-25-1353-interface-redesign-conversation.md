# Handoff: the interface redesign, batch 3

Supersedes: `2026-12-25-1248-interface-redesign-look.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-conversation`, stacked on `iterate/redesign-look`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- The owner approved building the screens as the mockups show them (2026-12-25, a decision card in the project thread: "Oui, construis").
- Batch 1 (CHG-1064) is pull request 81 onto `main`, open, not merged (verified, GitHub API, at c60e248).
- Batch 2 (CHG-1065) is pull request 82 onto `iterate/redesign-foundations`, open, not merged. Its CodeRabbit review is addressed and resolved in 49397b7 (verified, GitHub API).
- Batch 3 (CHG-1066), the message box holding its pickers and folded steps naming their files, is committed as "Hold the pickers in the message box and name the files in folded steps (CHG-1066)", b8fd6b3 (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-look` (assumed). CI runs only on pull requests targeting main, so stacked ones get no `check` run until retargeted and main is merged into them.
- The full test suite and `bun run typecheck` pass, and `bun run check` shows only warnings in untouched files (verified on 2026-12-25; after that full run only style keys were sorted, and the commit hook's related tests passed).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-conversation.md), not proven: the look awaits the owner, and no Android device, packaged app or real harness was run.
- Review: one fresh reviewer, two axes. The overlap of the pickers, the accessible name, list spacing, the follow-up box and the counting of files from actions are fixed; the limits of the file count are written in the specification; none open. The reviewer was not asked a second time.

## Decisions

- Outlore is a theme beside the ten classic ones, chosen by hand. `defaultRealmTheme` stays Iskios: changing it breaks the adoption of a stored theme into the seeded Realm.
- A theme's typeface is filled into style entries that give a `fontSize` (`apps/app/src/foundation/typeface.ts`). A text style with no size is drawn in the system face: give it one.
- A message box with nothing to choose or attach keeps one row (`apps/app/src/ui/controls.tsx`).
- Files touched are counted from reported calls and from actions whose details begin with a file tool's name; `readFileSummary` in `packages/contracts/src/activities.ts` is shared by the host and the app.

## Next

1. Open the pull request of batch 3, request a CodeRabbit review and address it.
2. Start batch 4 of the plan (the desktop shell) without waiting for the merges.
3. Ask the owner before merging any pull request of this redesign, in the order 81, 82, then batch 3's.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- The web tabs expose no selected state to assistive technology (`aria-selected` is absent), as before this work. Batch 10 of the plan.
- On the Companions tab with a narrow column, a model's name in the fallback order is cut to one letter. Batch 7 or 8 of the plan.
- A phone's quest header draws its buttons over the title. Batch 5 of the plan.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 and https://github.com/Dyrits/OUTLORE/pull/82
