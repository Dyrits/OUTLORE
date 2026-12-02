# Handoff — Realm workspaces Batch 4 (2026-12-02 08:50)

## Where the work stands

- **Worktree**: `.worktrees/realms-redesign` on stacked branch `worktree/realms-redesign-batch4` (branched from `worktree/realms-redesign-batch3` at `43b19df4`, PR #17).
- **Main checkout**: untouched (`fix/connectors` with pre-existing `harnessProcesses` edits).
- **Batch 1 (`CHG-0870`)**: PR #13 (`8c4e0619`, handoff `8d898237`, CodeRabbit answered).
- **Batch 2 (`CHG-0871`)**: PR #15 (`cbebd95`, handoff `6cf811a6`, stacked on PR #13).
- **Batch 3 (`CHG-0872`)**: PR #17 (`02718dc5`, handoff `43b19df4`, stacked on PR #15).
- **Batch 4 (`CHG-0873`)**: committed at `62bd57b4` on `worktree/realms-redesign-batch4`.
  - **Crests (`apps/app/src/crest/`)**: `crestRules.ts` (`crestOf`, `shuffleCrest`, `crestColorsOf` WCAG >= 4.5:1), `crestView.tsx`, `crestPillPreference.ts` (`Icons` / `Dots`), `crestPill.tsx` (wired into `LookCard` and phone `sideMenu.tsx`).
  - **Realm cards & switching (`apps/app/src/realms/`)**: `realmCards.ts` (device-local card-only cache per ADR 0030), `realmContext.tsx` (`RealmProvider` / `useRealms`), wired into `App.tsx` driving `ThemeProvider` live on Realm switch, plus `activeRealmId` wired into `connectorsSection.tsx` and all three `ReadChronicle` callers (`chronicleActivity.tsx`, `phoneBar.tsx`, `sidebar.tsx`).
  - **Realm sidebar (`apps/app/src/shell/realmSidebar/`)**: `outpostLineRules.ts` (pinned-then-recent capped at 4 + `+N`), `activitySection.tsx`, `outpostLine.tsx`, `realmSidebar.tsx`.
  - **Quick open (`apps/app/src/shell/quickOpen/`) & Workshop Hosts (`apps/app/src/settings/hostsCard.tsx`)**: `quickOpenRules.ts`, `quickOpenModal.tsx`, and `HostsCard` wired into Workshop `remote` section (`settings.tsx`).
  - **Verification**: proof in `documentation/verification/2026-12-02-crests-realms-sidebar-batch4.md` (C1–C4 proven); Biome 1,635 files clean; 7-workspace typecheck exit 0; all 167 `apps/app` + `apps/desktop` test files (1,441 tests) green.

## What remains

1. Push `worktree/realms-redesign-batch4` and open a stacked PR targeting `worktree/realms-redesign-batch3`.
2. **Batch 5 (Arrangements & 4×2 split panes)**: `arrangement*.ts` split tree (`Leaf | Split`, max 4 columns × 2 rows = 8 panes, 380 px minimum pane width, LRU folding, single-child collapse, `open`, `splitDown`, `dropOnEdge`, `fold`, `reveal`, `resize`, `layoutOf`), `arrangementStore.ts` (versioned per-host per-quest persistence dropping deleted errands), and `usePaneTree.ts` / `paneTreeHost.tsx`.
3. Address CodeRabbit review feedback on PRs #15, #17, and the new Batch 4/5 PRs as reviews arrive.

Change numbers corrected on 2026-12-02 after the Realm entries were renumbered (CHG-0869 belongs to PR #14).
