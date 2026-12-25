# Handoff: the interface redesign, batch 2

Supersedes: `2026-12-25-1117-interface-redesign-foundations.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-look`, stacked on `iterate/redesign-foundations`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batch 1 (CHG-1064) is pull request 81, open, not merged: CodeRabbit reviewed it, its one finding is fixed and resolved, and CI passes on c60e248 (verified, GitHub API).
- Batch 2 (CHG-1065), the Outlore theme and its typeface, is committed as "Add the Outlore theme and its typeface (CHG-1065)", 6df5fae (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-foundations` (assumed). CI runs only on pull requests targeting main, so that one gets no `check` run until it is retargeted and main is merged into it.
- `bun run test`, `bun run typecheck` and `bun run check` pass (verified, run on 2026-12-25).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-look.md), not proven: the look awaits the owner, and no Android device or packaged app was run.
- Review: one fresh reviewer, two axes. All findings applied or dismissed with a reason, none open; the reviewer was not asked a second time. The reproduction of the proof then found text still in the system face, which is fixed and checked on 30 screens.

## Decisions

- Outlore is a theme beside the ten classic ones, chosen by hand. `defaultRealmTheme` stays Iskios: changing it breaks the adoption of a stored theme into the seeded Realm.
- A theme's typeface is filled into style entries that give a `fontSize` (`apps/app/src/foundation/typeface.ts`). A text style with no size is drawn in the system face: give it one.
- The owner has not yet approved the mockups or the behavior changes listed at the end of the plan.

## Next

1. Request a CodeRabbit review on the pull request of batch 2 and address it.
2. Ask the owner before merging pull request 81, then this one.
3. Start batch 3 of the plan without waiting for the merges (the owner allows stacked pull requests).

## Open questions

- Does the owner approve the mockups and the behavior changes, including whether Realms should start in Outlore? The owner answers.
- The web tabs expose no selected state to assistive technology (`aria-selected` is absent), as before this work. Batch 10 of the plan.
- On the Companions tab with a narrow column, a model's name in the fallback order is cut to one letter (seen in the classic theme One). Not checked against the previous release. Batch 7 or 8 of the plan.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull request 81: https://github.com/Dyrits/OUTLORE/pull/81
