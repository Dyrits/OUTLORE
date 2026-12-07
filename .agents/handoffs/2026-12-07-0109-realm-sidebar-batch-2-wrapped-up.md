# Handoff: Realm interface revision — Batch 2 wrapped up and PR ready

Supersedes: `2026-12-06-2321-realm-sidebar-batch-2-closed.md`
Workspace: `OUTLORE` on branch `iterate/realm-sidebar` (branched from `iterate/realm-columns` at `76a3b3cf`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Ship Batch 2 of the `0.3.1-Experimental` Realm interface revision (tasks `17`–`27`: per-Realm Borderlands channels with migration `0086_realm_borderlands`, Realm-scoped channel context/tools, `ReadInbox` and `ReadStatusRows`, Outposts tree with drag/pin/reorder, Status view, Inbox page, Archive History tab, Workshop Chronicler entry, and the new wide sidebar, flat bottom bar, tucked top-bar toggle, and wide Quick open) reviewed, verified, pushed, and opened as a PR against `iterate/realm-columns`.

## State

- **Work commits** (verified via `git log 76a3b3cf..HEAD`):
  - `8e20e7d7` — Settle batch 1 open questions and approve batch 2 tasks 17-27 (CHG-0977)
  - `36193df7` — Give each Realm its own Borderlands channel with migration 0086 (task 17)
  - `0e3be5be` — Scope Outpost and Borderlands channels to their own Realm (task 18)
  - `099b0501` — Add `ReadInbox` attention items and `ReadStatusRows` service reads (tasks 19–20)
  - `b25c016c` — Add Outposts tree view with status dots, unfolding quests/errands, pinning, reorder, and quest drag (tasks 21–22)
  - `a5b6f930` — Add Status view, Inbox page, Archive History tab, and Chronicler Workshop menu entry (tasks 23–25)
  - `3fcc0ef0` — Put the new Realm sidebar, bottom bar, Inbox row, and wide Quick open in place (task 26)
  - `7ef65478` — Record batch 2 verification, changelog CHG-0978, and handoff (task 27)
  - `991c9aed` — Apply wrap-up Standards and Specifications review fixes for Batch 2 (`SPEC-01`–`SPEC-07`, `STD-01`–`STD-10`)
- **Review outcomes** (verified by two independent reviewers after applying fixes):
  - **Specifications**: 7 resolved (`SPEC-01`–`SPEC-07`), 0 open. Note: `needsOwnerOf` was renamed to `readNeedsOwnerCount` in `packages/service/src/work/attentionItems.ts` (relevant when Batch 5 task 53 imports it).
  - **Standards**: 9 resolved (`STD-02`–`STD-10`), 1 partially resolved (`STD-01`: `realmLifecycle.ts` 227 lines, `outpostTree.tsx` 240 lines, `topBar.tsx` 253 lines are all under 256; pre-existing >256 line debt deferred on `apps/app/src/shell/wideShell.tsx` 299 lines, `apps/app/test/shell/quickOpen.test.ts` 483 lines, and `packages/service/test/work/realmLifecycle.test.ts` 380 lines).
- **Verification** (verified by running full commands after review fixes; recorded in `documentation/verification/2026-12-06-realm-sidebar-and-inbox.md`):
  - `bun run typecheck`: exit 0 in 7 of 7 workspaces.
  - `bunx biome check .`: exit 0 (6 warnings and 1 info, all pre-existing).
  - `bun run test`: exit 0 — 586 test files passed, 4 skipped (590); 4,990 tests passed, 31 skipped (5,021).
  - Automated acceptance 6, 8, and 10 checks and Blueprint Batch 2 Proofs P1–P6 are `CHECKED` in unit/service/static-render tests; live window appearance, pointer drag, second-device pin sync, and `bun run package` are `UNPROVEN` (awaiting human judgment).
- **Integration**: `origin/iterate/realm-columns` is at `76a3b3cf` and `origin/iterate/realm-sidebar` does not exist yet (nothing behind).
- **Unrelated local files left untouched and unstaged**: `documentation/inspirations.md`, `documentation/research/studio-2026-12-07.md`, and `skills/`.

## Decisions

- Batch 1's four open questions were settled in `CHG-0977` (`documentation/changelog/0.3.1-Experimental.md`): archived open errand falls back to list; last errand after returning to list stays per form factor; unreachable moved-open-quest row removed from `blueprint.md`; column resizer remains pointer-only.
- Wide `BottomBar` renders one flat row (`[toggle] [Workshop] [Crests] [Archive] [+ New Realm]`) via `CrestPill`/`CrestSwitcher` `isFlat`, while narrow/phone `SideMenu` keeps the floating pill and Chronicle unchanged.
- `InboxRow` carries `targetKind: "Channel" | "Quest" | "Errand"` so Rituals, Ritual runs, quests, errands, and channels route directly without depending on `ListMissions`. Channel scroll-to-target waits for `useAppNavigation.openChannel` to accept a `ChronicleTarget`.

## Next

1. Owner runs the throwaway-data live checks in `documentation/verification/2026-12-06-realm-sidebar-and-inbox.md` (`OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, port 8081 free) and `bun run package`, then reviews the PR on `iterate/realm-sidebar` (targeting `iterate/realm-columns`).
2. After owner approval, begin **Batch 3** (tasks `28`–`45`, currently Proposed: channel requests and quest answers with `0087_quest_answers`, forwarding with `0088_forwards`, read-only errands, and Claude Code background work starting with a probe).
3. Batches 4 (theme gallery & Crests, `0089_realm_gallery`) and 5 (attention dots from other paired hosts, using `readNeedsOwnerCount`) follow.

## Open questions

- Live visual and interactive acceptance of Batches 1 and 2 (owner, on desktop/web/phone).
- Approval to start Batch 3 (tasks `28`–`45`, Proposed) once PR review settles.

## Sources

- `documentation/capabilities/realm-workspaces/specifications.md`
- `documentation/capabilities/realm-workspaces/blueprint.md`
- `documentation/architecture-decision-record/0032-each-realms-borderlands-has-its-own-channel.md`
- `documentation/verification/2026-12-06-realm-sidebar-and-inbox.md`
- `documentation/changelog/0.3.1-Experimental.md` (`CHG-0977`, `CHG-0978`)
- `documentation/work-in-progress.md`
