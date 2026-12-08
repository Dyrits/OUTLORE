# Realm interface revision — Batch 2 closed (2026-12-06 23:21)

## State

- **Branch**: `iterate/realm-sidebar`, branched from `iterate/realm-columns` at `76a3b3cf`, **not pushed**.
- **Commits since `76a3b3cf`**:
  1. `8e20e7d7` — Settle batch 1 open questions and approve batch 2 tasks 17–27 (CHG-0977)
  2. `36193df7` — Give each Realm its own Borderlands channel with migration `0086_realm_borderlands` (task 17)
  3. `0e3be5be` — Scope Outpost and Borderlands channels to their own Realm (task 18)
  4. `099b0501` — Add `ReadInbox` attention items and `ReadStatusRows` service reads (tasks 19–20)
  5. `b25c016c` — Add Outposts tree view with status dots, unfolding quests/errands, pinning, reorder, and quest drag (tasks 21–22)
  6. `a5b6f930` — Add Status view, Inbox page, Archive History tab, and Chronicler Workshop menu entry (tasks 23–25)
  7. `3fcc0ef0` — Put the new Realm sidebar, bottom bar, Inbox row, and wide Quick open in place (task 26)
  8. Closeout commit — Task 27 verification record (`documentation/verification/2026-12-06-realm-sidebar-and-inbox.md`), changelog `CHG-0978`, `work-in-progress.md`, `specifications.md`, `blueprint.md`, and this handoff.
- **Working tree note**: an untracked `skills/` directory existed before this session and was intentionally left untouched.

## Verification

Run on `3fcc0ef0` (recorded in `documentation/verification/2026-12-06-realm-sidebar-and-inbox.md`):

- `bun run typecheck`: exit 0 in 7 of 7 workspaces.
- `bunx biome check .`: exit 0 (6 warnings and 1 info, all pre-existing in `documentation/architecture-audit/*.html` and `apps/app/src/ui/radioKeys.ts`).
- `bun run test`: exit 0 — 586 test files passed, 4 skipped (590); 4,989 tests passed, 31 skipped (5,020).
- **Not run**: live app on any screen or phone, second-device pin check, `bun run package`, Windows/Linux builds.

## Next

1. **Owner live checks & acceptance**: Run the throwaway-data live checks listed in `documentation/verification/2026-12-06-realm-sidebar-and-inbox.md` (and `2026-12-05-three-columns.md` for batch 1) with `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, plus `bun run package`.
2. **Push / PR**: On owner approval, push `iterate/realm-columns` and `iterate/realm-sidebar`.
3. **Batch 3 (tasks 28–45, Proposed)**: Channel as main conversation (`3a` requests & quest answers with `0087_quest_answers`, `3b` forwarding with `0088_forwards`, `3c` read-only errands & errand questions, `3d` background work starting with a Claude Code probe), followed by Batch 4 (theme gallery & Crests, `0089_realm_gallery`) and Batch 5 (attention dots from other paired hosts). All 32 tasks stay Proposed until approved by the owner.
