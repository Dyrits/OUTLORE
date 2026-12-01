# Proof: a read's cache identity is its request (CHG-0850)

Branch `mission/architecture-audit-4468b1cf`.
Run from the repository root with `bunx vitest run apps/app/test/foundation/queryIdentity.test.ts apps/app/test/foundation/useServiceQuery.test.ts apps/app/test/rituals/ritualRow.test.ts`, `bunx vitest run apps/app/test`, `bun run check`, and `bun run typecheck`.

## Claims

| # | Claim | Evidence | Verdict |
| --- | --- | --- | --- |
| C1 | Before the change, two hand-written keys for one identical request created separate cache entries and extra reads, and one key shared by two distinct requests collided. | Temporary baseline test run against unmodified `useServiceQuery.ts`: mounting `ReadAccountBudgets` under `"plan-limits"`, `"account-budgets"`, and `"usage-account-budgets"` left the third mount with `null` and sent 3 reads; mounting `ListSkills` for `"/a"` and `"/b"` under `"same"` sent 1 read and served `"/a"`'s data to `"/b"` (2/2 baseline assertions passed). | proven (before change) |
| C2 | `requestKeyOf` produces one canonical identity for equal requests regardless of top-level or nested field order, while separating requests that differ in any field or tag. | `apps/app/test/foundation/queryIdentity.test.ts` ("derives one canonical identity…" and "canonicalizes nested request objects…") and `ritualRow.test.ts` (`requestKeyOf(listedMissions) !== requestKeyOf(allMissions)`). | proven |
| C3 | Equal reads asked from multiple screens share one cache entry, one subscription, one in-flight request, and shared `refresh()` updates. | `apps/app/test/foundation/queryIdentity.test.ts` ("shares one cache entry and subscription across screens asking the same request" and "shares one in-flight client request when equal queries arrive with fields in different order"). | proven |
| C4 | Cache collisions and stale-key reads are impossible by construction when any request field differs or changes across renders. | `apps/app/test/foundation/queryIdentity.test.ts` ("keeps requests that differ in any field apart…" and "re-subscribes automatically when any request field changes and ignores equivalent re-renders"). | proven |
| C5 | Existing sharing, null-request, Strict Mode, topic filtering, in-place refresh, and all app tests stay green, and every call site compiles. | `bunx vitest run apps/app/test` (139 files, 1169 passed, 6 skipped), `bun run check` (0 errors across 1624 files), `bun run typecheck` (all 7 workspaces clean). | proven |

## Reproduction

```bash
bunx vitest run apps/app/test/foundation/queryIdentity.test.ts apps/app/test/foundation/useServiceQuery.test.ts apps/app/test/rituals/ritualRow.test.ts
bunx vitest run apps/app/test
bun run check
bun run typecheck
```
