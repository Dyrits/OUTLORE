# Handoff: permissions in the Workshop's Companions section

Supersedes: none
Workspace: OUTLORE repository, worktree `.worktrees/companion-permissions-settings-b2049030`, branch `mission/companion-permissions-settings-b2049030`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The Workshop has no Permissions section; the permission mode is part of the Companions section's configuration, global for now (the owner's words), with room left for a mode per companion or model later. Done means the owner has looked at the Companions section in the light and dark themes on the desktop and a phone, and the branch is merged.

## State

- Work commit `Put the permission mode in the Workshop's Companions section (CHG-0813)` (`db21d715`) and refactor commit `Move the sandbox note's wording out of the Permissions card and record the mutation proof (CHG-0813)` (`81338653`), both on the branch above, on top of `main`. The commit subjects keep `CHG-0813`, the number they were made under; main's Retry work took it, so the work is `CHG-0819` in the changelog. Verified: both commits passed the pre-commit hook (Biome, typecheck, related tests).
- The Companions section holds a Permissions card (`apps/app/src/settings/permissionModeCard.tsx`, wired by `permissionsSetting.tsx`) with the one `defaultPermissionMode`; a row opens `PermissionsScreen`, which keeps only the standing permissions and the history. Verified: files read and tests pass (`cd apps/app && bunx vitest run test/settings test/shell`: 33 files, 303 tests).
- Review: no open Standards or Specifications findings. One Standards refactor accepted and applied (`sandboxNoteOf` in `permissionModes.ts`); one smell dismissed (`vi.mock("react-native")` in the card test is the pattern of ten app tests). Open as a gap, not a finding: no test renders `SettingsScreen`, so the card's place in the Companions section is typechecked, not rendered.
- Proof: [2026-11-30-companion-permissions.md](../../documentation/verification/2026-11-30-companion-permissions.md), verdict not proven only because C7 (the look in both themes, desktop and phone) awaits the owner; C1 to C6 proven with before-and-after and four mutations.
- History: first built on local `main` with three unpublished connector commits and merged with `origin/main` once, then rebased twice onto `main` (2026-12-01, after pull requests 7 and 8). The connector commits are in `main` through pull request 8, so this branch carries the Permissions work and the review fixes of PR #6 (CHG-0820). Of the review's connector findings, the ones pull request 8's own review round had already fixed (the failed-listing mark, overlapping listings, a sign-in outliving its connector, the downgrade hazard; CHG-0815 to CHG-0817) are dropped in favour of `main`'s; the two it had not — a listing that a removal replaced, and a secret used through the removed installation's backend — are fixed here, on top of `main`'s versions of the same files.
- PR #6 (`mission/companion-permissions-settings-b2049030` into `main`) carries the permissions work (CHG-0819) and its review fixes (CHG-0820); each push and each reply on it awaits the owner's approval.
- `test/editors/presetChooser.test.ts` fails to parse with and without this work (verified): pre-existing.

## Decisions

- Global for now, one setting, no contract or migration (the owner: "Let's make it global for now").
- The standing permissions and history stay on their page behind a row of the card, because the lists grow without bound and would make Companions very long, especially on a phone.
- The Workshop always opens at Look and feel (`initialSettingsSection`), since Permissions no longer leads the menu.
- The phone's "Let threads use this phone" card moved with the permissions, to below the Permissions card in Companions.

## Next

1. Push the branch and open the pull request once the owner approves; the checks of the merged tip are recorded in the commit of this handoff.
2. Look at the Permissions card in a desktop window and on a phone, in both themes: its place under the Presets card, wrapping at narrow widths, the row that opens the Permissions page and the way back.
3. Later, a per-companion or per-model mode: it would sit in the same card, and needs its own specification first.

## Open questions

- Whether the card belongs higher in the Companions section.

## Sources

- [Changelog entry CHG-0819](../../documentation/changelog/0.2.14-Pre-Alpha.md)
- [Proof](../../documentation/verification/2026-11-30-companion-permissions.md)
- [action-approval specifications, Permission modes and Permissions page](../../documentation/capabilities/action-approval/specifications.md)
- `apps/app/src/settings/permissionModeCard.tsx`, `permissionsSetting.tsx`, `settingsSections.ts`, `apps/app/src/shell/location.ts`
