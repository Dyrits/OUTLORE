import { describe, expect, it } from "@effect/vitest";
import { keyProviders } from "@outlore/contracts";
import { Effect, Redacted } from "effect";
import { keyEnvironmentOf } from "../../src/harness/accountKeys.ts";
import { Vault } from "../../src/vault/index.ts";
import { accountKeyKind, keyConnectorIdOf } from "../../src/work/accountKeys.ts";
import { addKeyAccount, claudeOf, inWorld, withHarnessAnswers } from "../fixtures/keyAccounts.ts";
import { call } from "../fixtures/service.ts";
import { fakeCustody } from "../fixtures/vault.ts";

// API key accounts (provider-accounts): what the Vault's states do to adding and replacing a key.

describe("the Vault's states when a key is added or replaced", () => {
  it.live("adds no account when the Vault is not protected from a harness, and says why", () =>
    inWorld(
      () =>
        Effect.gen(function* () {
          const refused = yield* Effect.flip(
            call({ _tag: "AddKeyAccount", key: Redacted.make("sk-key"), label: "Z.ai plan", provider: "zai" }),
          );
          expect(refused.message).toContain("Not protected from Claude Code");
          const listed = yield* call({ _tag: "ListHarnesses" });
          expect(claudeOf(listed.harnesses)?.accounts).toHaveLength(1);
          expect(JSON.stringify(refused)).not.toContain("sk-key");
        }),
      {
        // A holder a sandboxed command can read, and a harness whose sandbox does not hide the Vault's folder.
        custody: fakeCustody("keychain", true),
        harness: withHarnessAnswers({
          readVaultDenial: (harness) =>
            Effect.succeed({ harness, reason: "The sandbox shows the folder.", status: "Unverified" }),
        }),
      },
    ),
  );

  it.live("adds no account while the Vault is locked, and keeps the old key when a replacement is refused", () =>
    inWorld((custody) =>
      Effect.gen(function* () {
        const { directory, id } = yield* addKeyAccount("zai", "Z.ai plan", "first-key");
        custody.locked = "The Keychain is locked.";
        const refusedAdd = yield* Effect.flip(
          call({ _tag: "AddKeyAccount", key: Redacted.make("other"), label: "Another", provider: "kimi" }),
        );
        expect(refusedAdd.message).toContain("locked");
        const refusedReplace = yield* Effect.flip(
          call({ _tag: "ReplaceAccountKey", accountId: id, key: Redacted.make("second-key") }),
        );
        expect(refusedReplace.message).toContain("locked");
        // Neither left a trace: no account was added and the held key environment is still the old key's.
        custody.locked = null;
        const listed = yield* call({ _tag: "ListHarnesses" });
        expect(claudeOf(listed.harnesses)?.accounts.map((account) => account.label)).toEqual([
          claudeOf(listed.harnesses)?.accounts[0]?.label,
          "Z.ai plan",
        ]);
        expect(keyEnvironmentOf(directory).ANTHROPIC_AUTH_TOKEN).toBe("first-key");
      }),
    ),
  );

  it.live("replaces the held environment with the new key's, and shows the key nowhere", () =>
    inWorld(() =>
      Effect.gen(function* () {
        const { directory, id } = yield* addKeyAccount("zai", "Z.ai plan", "first-key");
        expect(keyEnvironmentOf(directory).ANTHROPIC_AUTH_TOKEN).toBe("first-key");
        const replaced = yield* call({ _tag: "ReplaceAccountKey", accountId: id, key: Redacted.make("second-key") });
        expect(keyEnvironmentOf(directory)).toMatchObject({
          ANTHROPIC_AUTH_TOKEN: "second-key",
          ANTHROPIC_BASE_URL: keyProviders.zai.baseUrl,
        });
        expect(JSON.stringify(replaced)).not.toContain("second-key");
        const vault = yield* Vault;
        const sealed = yield* vault.withSecret(keyConnectorIdOf(id), accountKeyKind, (secret) =>
          Effect.succeed(Redacted.value(secret)),
        );
        expect(sealed).toBe("second-key");
      }),
    ),
  );
});
