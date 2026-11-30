# Proof: the seven Specifications findings of the API key accounts (CHG-0805 to CHG-0811)

- **Verdict:** proven by tests against stand-ins; no live vendor, Vault holder or window was used
- **Work:** branch `mission/next-batch-after-phone-icon-tabs-65a46a6e`, starting commit `acd2bf23`
- **Agreement:** the seven findings `SPEC-01` to `SPEC-07` of CHG-0775 in [work in progress](../work-in-progress.md), the API key paragraph of the [provider accounts specification](../capabilities/provider-accounts/specifications.md), [ADR 0029](../architecture-decision-record/0029-api-key-accounts-keep-the-key-in-the-vault-and-hand-it-to-one-harness.md)
- **Environment:** macOS, Bun, Vitest 5.1.1 (`GIT_CONFIG_VALUE_0= CI=1`), the Claude Code stand-in (`test/fixtures/stand-in-claude.mjs`), a fake key holder and the fake harness; no live provider call
- **Date:** 2026-11-30

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A key account's plan limits are never probed, even before any list read its key | SPEC-01, CHG-0805 | proven |
| C2 | A turn on an unreadable key fails with a reason and starts no Claude Code; Retry runs once the Vault answers | SPEC-02, CHG-0806 | proven |
| C3 | Replacing a key restarts the pooled process with the new key; an unchanged key keeps it | SPEC-03, CHG-0807 | proven |
| C4 | `ListHarnesses` reads a key account Unknown with no models on an uninstalled harness, SignedOut with none on an unreadable key | SPEC-04, CHG-0808 | proven |
| C5 | The Companion button uses the account's model labels | SPEC-05, CHG-0809 | proven (static render) |
| C6 | Both key forms refuse a whitespace-only key and trim; Enter obeys the same rule | SPEC-06, CHG-0810 | proven for the rule; the field's Enter is not rendered |
| C7 | The listed test gaps are covered | SPEC-07, CHG-0811 | proven |

## Evidence

### C1 to C6: red on the starting commit, then green

- **Check:** the new tests were written first and run on `acd2bf23` with only the tests (and the stand-in's logging) changed. Nine failed, the rest of the two files passed:
  - `test/work/keyAccounts.test.ts`: `are never probed, which would be a real turn on the key…` (C1: the key account's folder was asked), `reads as signed out, and offers no models, while its key cannot be read` and `reads as unknown, and offers no models, while its harness is not installed` (C4: SignedIn with models).
  - `test/harness/claudeKeyAccounts.test.ts`: `fails with a reason, and starts no Claude Code, when the key cannot be read` (C2: the turn ran) and `restarts Claude Code with the new key after the key is replaced` (C3: starts were `["old-key"]`).
  - `apps/app/test/settings/providerRules.test.ts`: three tests of whitespace keys, trimming and `submittedKeyOf` (C6).
  - `apps/app/test/editors/companionPicker.test.ts`: `names the model by the account's own label…` (C5: the button read "Glm-5.4").
- **Result after the fixes:** the same files pass (`test/work/keyAccounts.test.ts` and `test/harness/claudeKeyAccounts.test.ts`: 24 passed; the two app files: 21 passed).
- **Reproduce:** from `packages/service`, `GIT_CONFIG_VALUE_0= CI=1 bunx vitest run test/work/keyAccounts.test.ts test/harness/claudeKeyAccounts.test.ts`; from `apps/app`, `GIT_CONFIG_VALUE_0= CI=1 bunx vitest run test/settings/providerRules.test.ts test/editors/companionPicker.test.ts`.

### C7: tests that passed at the start, shown able to fail

SPEC-07 asks for tests of paths that already worked, so they cannot be red on the starting commit. Each was shown able to fail by changing the code it checks (a script edited one line of `packages/service/src`, ran the two service test files, and restored the file; the tree matched the copy taken before):

| Gap | One-line mutation | Tests that failed |
| --- | --- | --- |
| `ApiKey` billing | `claudeTurn.ts`: a key account no longer forces `ApiKey` | 1 (`reads the key from the Vault after a restart… and bills the key`) |
| Vault NotProtected | `vault.ts`: the protection check always passes | 1 (`adds no account when the Vault is not protected…`) |
| Vault locked | `keyAccounts.ts`: a Vault failure on add is ignored | 2 (locked, NotProtected) |
| Secret deletion | `accounts.ts`: `removeAllOf` removed | 1 (`deletes its sealed key, its held environment and its folder`) |
| Removal refused while a quest is open | `accounts.ts`: the count check never refuses | 1 (`is refused while a quest that is not ended runs on it…`) |
| `ReplaceAccountKey` env update | `keyAccounts.ts`: no reload after the replace | 2 (the environment test, the restart test) |
| Restart reload | `accountKeys.ts`: `prepareAccountKey` reads nothing | 3 (reads after restart, keeps one process, fails with a reason) |
| `openrouter` env mapping | `accountKeys.ts`: the small model maps to the main one | 6 (the OpenRouter test and the five provider rows) |

## What these do not show

No real key, vendor endpoint, Keychain lock or Providers screen was used; the stand-in Claude Code and a fake key holder stand in for them. The Enter guard of `ReplaceKey` is the same `submittedKeyOf` the button's state reads, but no test presses Enter in a rendered field.

## Full runs

- `bun run typecheck` (7 workspaces): exit 0.
- `GIT_CONFIG_VALUE_0= CI=1 bun run test packages/service apps/app`: 392 files passed, 7 skipped; 3,371 tests passed, 80 skipped; exit 0.
- `bunx biome check` on the changed files: clean after its formatting was applied.
