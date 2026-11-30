# Handoff: phone bar icons and pane icon tabs

Supersedes: none
Workspace: OUTLORE repository, branch `feat/phone-icon-tabs`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The phone's bottom bar shows a quest's or errand's own icon once one is open (crossed swords and the three-branch mark when none is), and the pane tabs under the top bar are an elegant icon bar whose selected tab unfolds its name. Done means the owner has looked at it on a phone and approved the look.

## State

- Commit `Show a quest's or errand's own icon on the phone bar and make the pane tabs an icon bar` (CHG-0797) is on `feat/phone-icon-tabs`, branched from `main` at `0e17173d`. Verified: the pre-commit hook (Biome, typecheck, related tests) passed.
- `barIconsOf` in `apps/app/src/shell/phoneSelection.ts` chooses the bar's icons; its three tests pass and two fail under a mutation (verified, [proof](../../documentation/verification/2026-11-30-phone-icon-tabs.md)).
- `apps/app/src/conversation/paneTabs.tsx` holds the icon bar (touch only: `isTouch` is `onBack !== undefined`); the desktop segmented control is unchanged. The icon bar's look and unfolding were never run: assumed to work, awaiting the owner.
- Review: no open Standards or Specifications findings. The stale phone-bar lines of the conversation-panes specifications were updated to the owner's agreed behavior (2026-11-30).
- `test/editors/presetChooser.test.ts` fails to parse with and without this work (verified): pre-existing, not touched.

## Decisions

- Remove the gold dot; the single versus multi icon carries the state (the owner: yes to Q1).
- Icon bar instead of a segmented control or underline text tabs, with the selected tab unfolding its name (the owner's comment on Q2); phones only (Q3).
- Missives is a speech bubble and History a clock, both drawn new in `paneTabs.tsx`; every other tab reuses an existing app icon.

## Next

1. Look at it on a phone or narrow window: the unfolding, the icons, the scroll into view with six tabs, and that desktop still shows the segmented control.
2. Adjust the look as the owner asks; add a component test of the tab bar if it stays.
3. The pull request awaits the owner's approval.

## Open questions

Whether the owner wants the icon bar on desktop too (Q3 said phones only for now), and whether Rituals and Ritual should share the moon icon with no further distinction.

## Sources

- [Changelog entry CHG-0797](../../documentation/changelog/0.2.14-Pre-Alpha.md)
- [Proof](../../documentation/verification/2026-11-30-phone-icon-tabs.md)
- [conversation-panes specifications, the phone's bar](../../documentation/capabilities/conversation-panes/specifications.md)
- `apps/app/src/conversation/paneTabs.tsx`, `apps/app/src/shell/phoneBar.tsx`, `apps/app/src/shell/phoneSelection.ts`
