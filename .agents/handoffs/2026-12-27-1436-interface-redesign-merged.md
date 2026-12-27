# Handoff: the interface redesign, merged, release left

Supersedes: `2026-12-26-1622-interface-redesign-reviewed.md`
Workspace: Dyrits/OUTLORE, branch `main`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- The owner asked for all the pull requests to be merged (2026-12-27).
- Pull requests 81 to 101 are merged into `main` in order, each after `main` was merged into its branch and its `check` passed (verified 2026-12-27). After 101, the tree of `main` was the tree of the branch that passed (verified).
- Pull request 102 (README screenshots, draft release notes) carries this file. Reading it on `main` means 102 is merged.
- Not released. The changelog for 0.4.3-Experimental is a draft.

## Decisions

- The README shows the redesign's screenshots and says the version is not released; it still recommends 0.2.15-Pre-Alpha.
- The pictures use the Outlore theme, picked by hand: no Realm changes theme by itself.

## Next

1. Ask the owner whether to release 0.4.3-Experimental. The merge approval does not cover it.
2. On a yes: the release pull request (final changelog with breaking changes, README warning, work in progress), a test build of the Package workflow, the merge, then the annotated tag on `main`. A cloud session could not push tags at the last release, so the tag came from the owner's machine.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- Do the new screenshots suit the owner? Asked in the project thread.
- Does the small **Esc** button now in desktop Quick open suit the owner? It is not in the mockups; a review asked for a named close button.
- No screen reader and no Android build was run.
- The edges between panes cannot be dragged from the keyboard, and pages have no level-one heading.
- The GIF scenes under `documentation/readme/recording/scenes/` still press controls by their 0.2.13 names, and the GIFs show that version.
- **Replace API key** takes the focus after its menu closes; not checked live, the demo has no API key account.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 340px wide the composer's buttons wrap onto two lines.
- An effort sent from the phone's Companion sheet carries the whole runner; needs a change to the host's contract.
- Pairing again from an unreachable host's screen has no way back, as before the redesign.
- No test mounts `AppScreen`, and some dialog and action tests replace modules with `vi.mock`, against the conventions.
- A `ReadInbox` answer is not bounded by its number of rows, and each row now carries up to 240 characters of preview (noted by CodeRabbit on pull request 87; the channel's whole-message limit is 32 MiB). Not changed.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Verification records: `documentation/verification/2026-12-26-redesign-*`
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /102
