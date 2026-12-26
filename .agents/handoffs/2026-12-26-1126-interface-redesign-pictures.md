# Handoff: the interface redesign, batch 10 built, reviews and merges left

Supersedes: `2026-12-26-1023-interface-redesign-finish.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-pictures`, stacked on `iterate/redesign-finish`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Every batch is built. Batches 1 to 9 are pull requests 81 to 100, batch 10 is 101 (accessibility) and 102 (screenshots, release notes, a channel's quote line), all stacked and open (verified on 2026-12-26).
- 102's work is committed as "Show the redesign in the README, and fix a channel's quote line (CHG-1086)", c6dfd37 (verified, `git log`). On it: 740 test files, 5864 tests, typecheck, lint at its baseline, desktop build (verified). A second agent reviewed it and another reproduced its proof.
- Proof: [the verification record](../../documentation/verification/2026-12-26-redesign-pictures.md): C1 to C3 proven, C4 (the look of the pictures) awaits the owner.
- CodeRabbit has reviewed 87 to 97; findings are fixed and merged up to this branch (verified for 96 and 97). 98 to 102 are not asked.
- The whole suite was last run before 97's fix, which changes only that record's scripts (verified, `git diff`).

## Decisions

- The README shows the redesign's screenshots and says the version is not released; it still recommends 0.2.15-Pre-Alpha.
- The pictures use the Outlore theme, picked by hand: no Realm changes theme by itself.

## Next

1. Request CodeRabbit reviews one at a time (about one an hour) for 98 to 102. Address each on its own branch and merge up to this one.
2. Ask the owner before merging any pull request of this redesign, in order from 81, then whether to release 0.4.3-Experimental (the changelog holds draft release notes).

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- Do the new screenshots suit the owner? Asked in the project thread.
- No screen reader and no Android build was run.
- The edges between panes cannot be dragged from the keyboard, and pages have no level-one heading.
- The GIF scenes under `documentation/readme/recording/scenes/` still press controls by their 0.2.13 names, and the GIFs show that version.
- **Replace API key** takes the focus after its menu closes; not checked live, the demo has no API key account.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 340px wide the composer's buttons wrap onto two lines.
- An effort sent from the phone's Companion sheet carries the whole runner; needs a change to the host's contract.
- Pairing again from an unreachable host's screen has no way back, as before the redesign.
- No test mounts `AppScreen`, and some dialog and action tests replace modules with `vi.mock`, against the conventions.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /102
