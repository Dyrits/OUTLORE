# Verification: Thread kind module (CHG-0835)

Date: 2026-12-01
Branch: `mission/architecture-audit-88c3fe91`

## What was checked

1. **Kind × tool matrix and live MCP server**: `packages/service/test/work/threadKind.test.ts` verifies that `mayCallThreadTool`, `threadToolRefusalOf`, and `toolListingOf` agree for all 7 thread kinds × all 32 thread tools, that Companions refuse connector tools and Code Mode, that `readThreadKind` classifies all 7 thread kinds in SQLite, that MCP `tools/list` returns the kind-scoped listing and stays stable across calls, and that MCP `tools/call` still refuses unlisted tools server-side (ADR 0005).
2. **Existing behaviour preserved**: ran 13 related suites covering thread tools, titles, Rituals and reviewed scopes, Companions, Chronicler acting/settings/realms/app guide/proposals/authorization fingerprints, journals, phone tools, and thread panel tools.
3. **Tokens saved per turn** (measured with `tokensOf(JSON.stringify(listing))` on the non-phone catalogue with `answer_prompt`, 26 tools / 6,291 tokens unfiltered):
   - `chronicler` / `channel`: 25 tools, 5,800 tokens (491 saved)
   - `quest` / `errand`: 19 tools, 5,170 tokens (1,121 saved)
   - `aside`: 18 tools, 4,973 tokens (1,318 saved)
   - `ritualRun`: 21 tools, 5,648 tokens (643 saved)
   - `companion`: 2 tools, 301 tokens (5,990 saved)
4. **Lint and typecheck**: Biome check on all touched files and `bun run --filter '*' typecheck` across all 7 workspaces.

## Command results

- `bunx biome check packages/service/src/work/ packages/service/test/work/threadKind.test.ts packages/service/test/work/threadTools.test.ts packages/service/test/work/titles.test.ts`: passed (0 errors, 0 warnings).
- `bun run test packages/service/test/work/threadKind.test.ts`: 5 passed (5).
- `bun run test` on 14 related suites (`threadTools`, `titles`, `rituals`, `companionQuests`, `guildmasterActing`, `guildmasterAppGuide`, `guildmasterRealms`, `guildmasterSettings`, `guildmasterProposing`, `guildmasterAuthorizationFingerprint`, `journal`, `phoneTools`, `threadPanelTools`, `codeMode`): 111 passed (111) across 14 files.
- Workspace typecheck: 7/7 workspaces passed (`@outlore/contracts`, `@outlore/channel`, `@outlore/controller`, `@outlore/relay`, `desktop`, `app`, `@outlore/service`).
