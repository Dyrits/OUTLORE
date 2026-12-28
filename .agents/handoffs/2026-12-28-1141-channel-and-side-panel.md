# Handoff: the channel and one side panel

Supersedes: `2026-12-28-0803-release-0-4-3.md`
Workspace: Dyrits/OUTLORE, branches `iterate/drop-columns` (on `main`) and `iterate/side-panel` (on the first)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Make the wide window's layout simpler and more intuitive (owner, 2026-12-28): the Outpost's channel in the middle and one panel on the right with Quests and Details, as Claude Code lays out a project, its tab buttons included. Done when both pull requests are merged and the owner is content after using it.

## State

- 0.4.3-Experimental, with the redesign before this work, is published (verified in the previous session).
- `iterate/drop-columns` removes the three columns; the wide window shows the channel alone there, so it is not released on its own (verified: typecheck, 324 app test files).
- `iterate/side-panel` adds the stage in `apps/app/src/shell/stage/`, the tests, the documentation and CHG-1088 (verified: `bun run typecheck`, `bun run check`, `bun run test` with 716 files passing, both builds, 35 checks in the running app on the fake harness; see the proof).
- Review: an independent reviewer's findings are fixed. Left as they are, by decision: `shell/stage` and the shell import each other's modules, as `shell/columns` did; the panel list keeps the stored names of lists it no longer draws.
- The pull requests are opened after this file is written (assumed). CodeRabbit refuses a pull request over 100 files, which is why there are two.

## Decisions

- The owner chose "one conversation and one side panel", then "like Claude Code": channel in the middle, panel on the right with tabs and a back arrow (2026-12-28).
- A pressed Outpost shows its conversation and quest list; it no longer reopens the quest that was open there. Chosen by the agent for simplicity and not yet confirmed by the owner.
- The panel's quest list has no status filter or folding groups; archived quests are under Details, History, and in the Archive. Also not yet confirmed.
- Escape only ends Expand (CHG-0957 stands).
- Do not merge without the owner's yes.

## Next

1. Address the CodeRabbit reviews of both pull requests.
2. On the owner's yes, merge the first, retarget the second to `main`, merge `main` into it, push, wait for `check`, merge. The first gets no release between the two.
3. Release 0.4.4-Experimental only on the owner's request.

## Open questions

- Should a pressed Outpost reopen its last quest, as before? The owner answers.
- Should the Flat layout become the default, which is closer to Claude Code than Islands? The owner answers.
- Not seen: a real harness, a packaged app, a screen reader, Android.

## Sources

- [Specification](../../documentation/capabilities/realm-workspaces/specifications.md)
- [Changelog](../../documentation/changelog/0.4.4-Experimental.md)
- [Proof](../../documentation/verification/2026-12-28-side-panel.md)
- [Work in progress](../../documentation/work-in-progress.md)
