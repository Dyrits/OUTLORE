# Verification: connector gaps (CHG-0798 to CHG-0800)

Date: 2026-11-30
Scope: `packages/service/src/connectors`, `packages/contracts/src/connectorRequests.ts`, `apps/app/src/settings/connectorPanelBlocks.tsx` and `connectors/connectorWords.ts`.

## Claims and verdicts

| # | Claim | Verdict | Evidence |
| --- | --- | --- | --- |
| G1 | A listing that fails in class `Failed` warns the thread, shows Needs connecting on the card and the Borderlands panel, and clears once a listing works; an `Unreachable` listing stays Ready. | Proven | `listingFailure.test.ts` (2 tests) fails on the starting commit and passes now. |
| G2 | The GitHub entry sets `shouldUseSession`. | Proven (the flag) | `hostedCatalog.test.ts` fails without it. |
| G3 | The handshake cures GitHub's HTTP 400. | Unproven | No token was held; GitHub's page documents no session requirement either way (`docs/remote-server.md`, read 2026-11-30). If it does not, G1 makes the card say so. |
| G4 | The address is normalized (https only, no user, password, query or fragment, trailing slash dropped), refused for a connector with no `instance`, kept at install, shown on the card, and the backend is opened at `<address>/api/v4/mcp`; with none, at the default. | Proven | `instanceUrl.test.ts` (7 tests) fails on the starting commit and passes now; the app helper `installAddressOf` has 2 tests in `connectorChoices.test.ts`. |
| G5 | A self-managed GitLab serves MCP at `<instance>/api/v4/mcp` and needs an administrator to allow it. | Verified (primary source) | GitLab docs, "GitLab MCP server", read 2026-11-30. |
| G6 | The address field looks right in a window and on a phone. | Not run | Owner to look. |

## Red, then green

The tests were written first and run against the starting commit's sources (the source diff set aside and restored): 12 failed (`Test Files 4 failed, Tests 12 failed | 175 passed`). With the changes (`tsc --noEmit` of `packages/service` clean after the last fix, the 7-workspace typecheck run by the commit hook): `CI=1 bunx vitest run packages/service/test/connectors apps/app/test/connectors` gave 27 files passed, 1 skipped, 392 tests passed, 7 skipped.

## Reproduction

```bash
CI=1 bunx vitest run packages/service/test/connectors apps/app/test/connectors
bunx biome check packages apps/app
bun run typecheck
```
