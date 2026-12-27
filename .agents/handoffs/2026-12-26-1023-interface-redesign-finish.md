# Handoff: the interface redesign, batch 10, keyboard, screen reader names and narrow windows

Supersedes: `2026-12-26-0741-interface-redesign-dialogs.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-finish`, stacked on `iterate/redesign-dialogs`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 9 are pull requests 81 to 100 and batch 10's first part is 101, all stacked and open (verified on 2026-12-26).
- Batch 10's work is committed as "Redesign batch 10: keyboard, screen reader names and narrow windows (CHG-1085)", 03262ea (verified, `git log`).
- On that work: full suite 740 files, 5861 tests, typecheck, lint at its baseline, desktop build, 9 live checks, 8 of 8 mutations, axe-core before and after (verified on 2026-12-26). A second agent reviewed it and another reproduced the proof.
- Proof: [the verification record](../../documentation/verification/2026-12-26-redesign-finish.md): C1 to C7 proven, C8 (the phone's model panel below Android's status bar) unproven.
- CodeRabbit has reviewed 87 to 96. Findings are fixed and merged up for 87 to 95 (assumed); 96's are not addressed yet (verified, pull request 96). 97 to 101 are not asked.

## Decisions

- Keys for widgets drawn as a `div` are handled once, on the document (`ui/widgetKeys.ts`).
- A menu opened over another menu's panel leaves the focus where it is (`useMenuKeys`, `takesFocus: false`), so the dialog under it returns the focus right.
- axe-core's label-content-name-mismatch findings are kept: the names carry the visible words in another order or punctuation.

## Next

1. Address 96's review on `iterate/redesign-connections`, merge up through 101. Then request CodeRabbit reviews one at a time (about one an hour) for 97 to 101.
2. Rest of batch 10: the README's screenshots, phone included (`documentation/readme/`, the recording script uses old names), and release notes.
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- No screen reader and no Android build was run.
- The edges between panes cannot be dragged from the keyboard, and pages have no level-one heading.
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
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /101
