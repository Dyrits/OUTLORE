# Proof: harness containment and capabilities on the harness definition

- **Verdict:** proven by unit and integration tests, Biome, and the 7-workspace typecheck; no live harness binary or window was used
- **Work:** branch `mission/architecture-audit-fa4e92ac` from `a2c3745f` on 2026-12-01
- **Agreement:** 2026-12-01 architecture audit candidate 5 (harness containment and facts on the definition, plus deletion of test-only `kimiProvider.ts` and `grok.ts`), CHG-0840
- **Environment:** macOS, Biome, `bun run typecheck`, Vitest 5 (`bunx vitest run`)
- **Date:** 2026-12-01

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The Vault probes every registered harness in `harnessNames` and labels every registered harness from `harnessLabels` | audit #5, ADR 0022 | proven |
| C2 | Every registered harness's adapter declares `containmentOf` and `readVaultDenial` with no silent default in `routeHarnesses`, `approvalTerms`, or `promptPolicy` | audit #5, ADR 0022 | proven |
| C3 | Harness-name branches in `attachmentRules.ts`, `vision.ts`, `contextWarning.ts`, `guildmasterPlace.ts`, `companionRefusals.ts`, `turnRunner.ts`, and `instructions.ts` read capability fields on the harness definition with unchanged behavior | audit #5, ADR 0008 | proven |
| C4 | Deleting `harness/kimiProvider.ts`, `harness/grok.ts`, and their test-only references leaves production unchanged | audit deletion note | proven |

## Evidence

- C1: `packages/service/test/vault/protection.test.ts` verifies `harnessLabelOf` against `harnessLabels` for all 12 registered harnesses (plus unknown and prototype keys) and verifies `vaultLayer` probes all 12 `harnessNames` and refuses a secret when an unverified harness (`cursor`) is reported.
- C2: `packages/service/test/harness/harnessCatalog.test.ts` builds the real `makeHarnessRouter` and checks `containmentOf` and `readVaultDenial` for every registered harness; `bun run typecheck` enforces required `containmentOf` and `readVaultDenial` on `HarnessAdapter`.
- C3: `packages/service/test/harness/harnessCatalog.test.ts` verifies a complete per-harness table for all 12 harnesses (`containment`, `canCompactItself`, `canResumeInterruptedInput`, `cheapestModel`, `imageInput`, `sandboxAdvice.hasAutomaticEscalation`, `isPlanLimitFor`, and `contextLimitLineOf`), alongside existing suites (`instructions.test.ts`, `contextWindow.test.ts`, `guildmasterPlace.test.ts`, `companionRefusals.test.ts`, `handover.test.ts`, `approvalsSandbox.test.ts`, `apps/app/test/attachments/`).
- C4: `bun run typecheck` and `packages/service/test/harness/providerDefinitions.test.ts` pass with `kimiProvider.ts`, `grok.ts`, and `grokProviderProfile.test.ts` removed.
- Suite run: 20 test files, 236 tests passed, 0 failed; Biome checked 312 files with 0 errors.
