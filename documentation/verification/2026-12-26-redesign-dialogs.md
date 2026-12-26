# Proof: New Outpost, New Realm and pairing (CHG-1084)

- **Verdict:** proven, but for the look and the phone app, which await the owner.
- **Work:** working tree on `f897485`, branch `iterate/redesign-dialogs`.
- **Agreement:** the [redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 9, its NewOutpost, NewRealm and PPair mockups, and the workspace-attachment, realm-workspaces and device-pairing specifications.
- **Environment:** Linux cloud container. Electron over the Expo web build with demo data, driven over CDP on port 9377, and the same web build in a plain Chromium on port 8123.
- **Date:** 2026-12-26

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | New Outpost is one step: Local folder (chosen), Git repository, New project, No folder, with the chosen one's fields under them and a way to close | mockup | proven |
| C2 | A Git URL and a GitHub `owner/repo` share one field, and each is cloned as what it is | mockup, workspace-attachment | proven |
| C3 | The arrow keys reach every source | found in review | proven |
| C4 | Opened from a quest with a folder chosen, the dialog offers no sources | existing behaviour | proven |
| C5 | No folder links no folder | workspace-attachment | proven |
| C6 | While an Outpost or a Realm is being made, the sources and the computers are shown as disabled | found in review | proven |
| C7 | New Realm asks for a name, a computer (with Add a host) and a Crest, and Cancel and the cross close it; theme and Look are folded | mockup, realm-workspaces | proven |
| C8 | New Realm's Crest grid starts with the Crest held and shows the one Shuffle picks, with the search under it | mockup | proven |
| C9 | A device with no host gets pairing as its whole screen, with no way out; a refused code says why | mockup, device-pairing | proven |
| C10 | With a host already, Add a host keeps its heading and a Cancel that leaves | existing behaviour | proven |
| C11 | On a 360px window New Outpost and its button fit | mockup | proven |
| C12 | The look of the three screens, and the phone app's camera scan | mockup | awaiting human judgment |

## Evidence

- **Tests:** `node node_modules/vitest/vitest.mjs run apps/app/test/outposts apps/app/test/realmManagement apps/app/test/crest apps/app/test/shell/addHostModal.test.ts`, 114 pass.
- **Shown able to fail:** [mutations.py](2026-12-26-redesign-dialogs/mutations.py), 18 mutations, each broken alone in a worktree with its own `bun install`, all caught (C2, C4 to C10).
- **Live:** [live-checks.py](2026-12-26-redesign-dialogs/live-checks.py), 9 checks, all pass (C1, C2 as a real clone of a `file://` repository, C3, C7, C8, C9, C11). On `f897485` all 9 fail. With the Git field taking the focus again, the arrow check fails; with the Crest grid not drawn again after Shuffle, its check fails.
- **Picture:** [screens.jpg](2026-12-26-redesign-dialogs/screens.jpg).
- **Not seen live:** the phone app (camera, scan, safe areas), a second paired computer in New Realm, Add a host's dialog, the dialog opened from a quest, the fields and Crest controls while busy, and a real GitHub clone.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| Full suite | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 739 files, 5858 tests pass; 5 files and 64 tests skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | baseline: 6 warnings, 1 info |
| Desktop build | `bun run build` in `apps/desktop` | pass |

## Review

One fresh reviewer, standards and specification. Fixed: the Git field took the focus from the arrow keys; the choices looked enabled while busy; a menu of many computers did not say the one chosen; Shuffle could leave the short grid scrolled; the pairing field did not say a code is accepted; three lines of documentation. Kept: a path such as `code/myrepo` typed in the Git field reads as a GitHub repository, as the field asks for a URL or `owner/repo`; a module mock of `react-native`'s `Modal` in the three new tests, as the existing dialog test does. The reviewer was not asked again.

## Reproduction

A second agent, with this record only, reran the 9 live checks, the 114 tests, the 18 mutations (all caught), typecheck, lint and the full suite, with the same results. It did not rebuild the desktop app or rerun the checks that need a restart. It found checks weaker than their claims: nothing saw whether the Crest grid showed the held Crest once scrolled or whether Shuffle changed it, New Outpost's cross was never pressed, and C6 and C10 said more than their tests. The live checks were then strengthened and C6, C8 and C10 narrowed, run by the author only.

## After review

The check scripts changed after CodeRabbit's review: they exit nonzero when a check fails or a mutation is not caught, `mutations.py` refuses the main checkout and puts the source back when terminated. Rerun in a scratch worktree with its own `bun install`: 18 of 18 mutations caught. The live checks were not rerun.

### Product fixes from the same review

Starting point `2391df3`. Each claim comes from a CodeRabbit comment on PR 100.

| Claim | Check | Shown able to fail | Verdict |
| --- | --- | --- | --- |
| R1: a disabled radio group (computers, sources) takes no arrow keys and is not a tab stop | `radioKeys.test.ts`, `outpostSourceChoices.test.ts`, `createRealmModal.test.ts` | fails on `2391df3`; 5 mutations | proven |
| R2: the short Crest gallery's order check cannot pass with a Crest missing | `crestGallery.test.ts` | the check is stricter only | unproven |

The review also asked for Theme and Look to say on web whether it is open. That line is in batch 10 (PR 101), whose tests expect it, so it is not repeated here.

`mutations.py` also holds back a termination while it writes the source back; that path was not exercised.

- **Regressions**, on these changes applied to the top of the stack (`iterate/redesign-pictures`): full suite 5873 passed, 64 skipped; typecheck passes; `bun run check` at its baseline (6 warnings, 1 info); desktop build passes.
- **Reproduction:** `mutations.py`, 23 of 23 caught, in a fresh worktree with its own `bun install`. No second agent reran it.
- **Not checked:** the running app and a real screen reader.
