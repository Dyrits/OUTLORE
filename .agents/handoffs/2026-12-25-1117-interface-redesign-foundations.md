# Handoff: the interface redesign, batch 1

Supersedes: none
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-foundations`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batch 1 (CHG-1064) is committed as "Start the interface redesign with its foundations (CHG-1064)", b6a8aee (verified, `git log`). Its pull request is opened after this handoff (assumed).
- `bun run test`, `bun run typecheck` and `bun run check` pass (verified, run on 2026-12-25; the last test edit was rerun with the related tests by the commit hook).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-foundations.md), not proven: the look awaits the owner.
- Review: one fresh reviewer, two axes. All findings applied, none open; the reviewer was not asked a second time, the author checked the fixes.
- Version file `documentation/changelog/0.4.3-Experimental.md`; the owner can rename the version at release.

## Decisions

- The ten classic themes stay. The mockups' colors and typeface come as a new theme in batch 2 (agent, in the plan; the owner has not seen this point).
- The owner has not yet approved the mockups or the three behavior changes listed at the end of the plan.

## Next

1. Request a CodeRabbit review on the pull request of batch 1 and address it.
2. Ask the owner before merging it.
3. Start batch 2 of the plan without waiting for the merge (the owner allows stacked pull requests).

## Open questions

- Does the owner approve the mockups and the three behavior changes? The owner answers.
- The web tabs expose no selected state to assistive technology (`aria-selected` is absent), as before this work. Batch 10 of the plan.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
