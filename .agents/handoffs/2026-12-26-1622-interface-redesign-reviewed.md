# Handoff: the interface redesign, built and reviewed, merges left

Supersedes: `2026-12-26-1126-interface-redesign-pictures.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-pictures`, the top of pull requests 81 to 102

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Every batch is built. Pull requests 81 to 102 are open and stacked, each on the one before, 81 on `main`; each reads as mergeable with no unresolved review thread (verified 2026-12-26).
- CodeRabbit reviewed every one but 86, which is over its 100-file limit and was reviewed by a second agent instead (verified: review lists). What it found on 98 to 102 is fixed on each branch and merged up.
- At the top, with the last fix: 742 test files, 5877 tests pass and 64 are skipped, typecheck passes, lint is at its baseline, the desktop build passes (verified).
- `main` has not moved since the stack began (verified, `git log`). CI runs only on pull requests that target `main`, so 82 to 102 have had no `check` run (81 passed it).
- Not released. The changelog for 0.4.3-Experimental is a draft.

## Decisions

- The README shows the redesign's screenshots and says the version is not released; it still recommends 0.2.15-Pre-Alpha.
- The pictures use the Outlore theme, picked by hand: no Realm changes theme by itself.

## Next

1. The owner has been asked whether to merge 81 to 102. On a yes: merge 81, then for each next one retarget it to `main`, merge `main` into it, push, wait for `check`, and merge.
2. Then ask whether to release 0.4.3-Experimental.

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
- Does the small **Esc** button now in desktop Quick open suit the owner? It is not in the mockups; a review asked for a named close button.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Verification records: `documentation/verification/2026-12-26-redesign-*`
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /102
