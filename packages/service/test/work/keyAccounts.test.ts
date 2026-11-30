import { existsSync } from "node:fs";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Redacted } from "effect";
import { keyEnvironmentOf } from "../../src/harness/accountKeys.ts";
import { fakeHarnessToolsLayer, forgetKeyEnvironment, hasKeyEnvironment } from "../../src/harness/index.ts";
import { Vault, VaultFailure } from "../../src/vault/index.ts";
import { accountKeyKind, keyConnectorIdOf } from "../../src/work/accountKeys.ts";
import { addKeyAccount, claudeAccountOf, claudeOf, inWorld } from "../fixtures/keyAccounts.ts";
import { call } from "../fixtures/service.ts";
import { distinctiveSecret } from "../fixtures/vault.ts";

// API key accounts (provider-accounts): a key is sealed in the Vault, the store holds only the provider and the model
// names, the account reads as signed in while its key is readable, and removing the account removes the key.

describe("API key accounts", () => {
  it.live("adds a Z.ai account that reads as signed in with its own models, and never shows the key", () =>
    inWorld(() =>
      Effect.gen(function* () {
        const secret = distinctiveSecret();
        const listed = yield* call({
          _tag: "AddKeyAccount",
          key: Redacted.make(secret),
          label: "Z.ai plan",
          provider: "zai",
        });
        const account = claudeAccountOf(listed.harnesses, "Z.ai plan");
        expect(account).toMatchObject({ detail: "Z.ai · API key", keyProvider: "zai", signIn: "SignedIn" });
        expect(account?.models?.map((model) => model.id)).toEqual(["glm-5.4", "glm-5.3-flash"]);
        expect(JSON.stringify(listed)).not.toContain(secret);
        // The key is in the Vault, not among the connectors' secrets the Vault's section shows.
        expect((yield* call({ _tag: "ReadVault" })).entries).toEqual([]);
      }),
    ),
  );

  it.live("takes the models the owner names, and OpenRouter needs them", () =>
    inWorld(() =>
      Effect.gen(function* () {
        const refused = yield* Effect.flip(
          call({ _tag: "AddKeyAccount", key: Redacted.make("sk-or-1"), label: "Router", provider: "openrouter" }),
        );
        expect(refused.message).toContain("model");
        const listed = yield* call({
          _tag: "AddKeyAccount",
          key: Redacted.make("sk-or-1"),
          label: "Router",
          models: ["moonshotai/kimi-k3.1-pro", " "],
          provider: "openrouter",
        });
        const account = claudeAccountOf(listed.harnesses, "Router");
        expect(account?.models?.map((model) => model.id)).toEqual(["moonshotai/kimi-k3.1-pro"]);
      }),
    ),
  );

  it.live("replaces a key, refuses to sign a key account in, and removes the key with the account", () =>
    inWorld((custody) =>
      Effect.gen(function* () {
        const listed = yield* call({
          _tag: "AddKeyAccount",
          key: Redacted.make("first"),
          label: "DeepSeek",
          provider: "deepseek",
        });
        const id = claudeAccountOf(listed.harnesses, "DeepSeek")?.id;
        if (id === null || id === undefined) return expect.unreachable("the account was added");
        yield* call({ _tag: "ReplaceAccountKey", accountId: id, key: Redacted.make("second") });
        const signIn = yield* Effect.flip(call({ _tag: "SignInAccount", accountId: id, harness: "claude" }));
        expect(signIn.message).toContain("API key");
        const removed = yield* call({ _tag: "RemoveAccount", accountId: id });
        expect(claudeOf(removed.harnesses)?.accounts).toHaveLength(1);
        expect(custody.keys.size).toBeGreaterThan(0);
        // Nothing of the account's key is left to read.
        const again = yield* call({ _tag: "ListHarnesses" });
        expect(claudeOf(again.harnesses)?.accounts).toHaveLength(1);
      }),
    ),
  );

  it.live("trims a pasted key, and refuses one of only whitespace, adding and replacing", () =>
    inWorld((custody) =>
      Effect.gen(function* () {
        const blank = yield* Effect.flip(
          call({ _tag: "AddKeyAccount", key: Redacted.make(" \n\t "), label: "Z.ai plan", provider: "zai" }),
        );
        expect(blank.message).toBe("Give the key.");
        expect(custody.keys.size).toBe(0);
        expect(claudeOf((yield* call({ _tag: "ListHarnesses" })).harnesses)?.accounts).toHaveLength(1);
        const { directory, id } = yield* addKeyAccount("zai", "Z.ai plan", "  first-key\n");
        expect(keyEnvironmentOf(directory).ANTHROPIC_AUTH_TOKEN).toBe("first-key");
        const refused = yield* Effect.flip(
          call({ _tag: "ReplaceAccountKey", accountId: id, key: Redacted.make("   ") }),
        );
        expect(refused.message).toBe("Give the key.");
        expect(keyEnvironmentOf(directory).ANTHROPIC_AUTH_TOKEN).toBe("first-key");
        yield* call({ _tag: "ReplaceAccountKey", accountId: id, key: Redacted.make("\tsecond-key ") });
        expect(keyEnvironmentOf(directory).ANTHROPIC_AUTH_TOKEN).toBe("second-key");
      }),
    ),
  );

  it.live("refuses to replace the key of a sign-in account", () =>
    inWorld(() =>
      Effect.gen(function* () {
        const added = yield* call({ _tag: "AddAccount", harness: "claude", label: "Work" });
        const id = claudeAccountOf(added.harnesses, "Work")?.id;
        if (id === null || id === undefined) return expect.unreachable("the account was added");
        const refused = yield* Effect.flip(
          call({ _tag: "ReplaceAccountKey", accountId: id, key: Redacted.make("key") }),
        );
        expect(refused.message).toContain("no API key");
      }),
    ),
  );
});

describe("an API key account the host cannot read or run", () => {
  it.live("reads as signed out, and offers no models, while its key cannot be read", () =>
    inWorld((custody) =>
      Effect.gen(function* () {
        const { directory } = yield* addKeyAccount("zai", "Z.ai plan", "locked-later");
        // A start of the host: nothing is held, and the Vault cannot answer.
        forgetKeyEnvironment(directory);
        custody.locked = "The Keychain is locked.";
        const listed = yield* call({ _tag: "ListHarnesses" });
        const account = claudeAccountOf(listed.harnesses, "Z.ai plan");
        expect(account).toMatchObject({ detail: "Z.ai · API key not readable", signIn: "SignedOut" });
        expect(account?.models).toBeUndefined();
        // Once the Vault answers again, the next list reads the key.
        custody.locked = null;
        const again = claudeAccountOf((yield* call({ _tag: "ListHarnesses" })).harnesses, "Z.ai plan");
        expect(again).toMatchObject({ signIn: "SignedIn" });
        expect(again?.models?.map((model) => model.id)).toEqual(["glm-5.4", "glm-5.3-flash"]);
      }),
    ),
  );

  it.live("reads as unknown, and offers no models, while its harness is not installed", () =>
    inWorld(
      () =>
        Effect.gen(function* () {
          yield* addKeyAccount("zai", "Z.ai plan", "installed-later");
          const listed = yield* call({ _tag: "ListHarnesses" });
          expect(claudeOf(listed.harnesses)?.problem).not.toBeNull();
          const account = claudeAccountOf(listed.harnesses, "Z.ai plan");
          expect(account).toMatchObject({ keyProvider: "zai", signIn: "Unknown" });
          expect(account?.models).toBeUndefined();
        }),
      { harnessTools: fakeHarnessToolsLayer([], undefined, new Set(["claude"])) },
    ),
  );
});

describe("removing a key account", () => {
  it.live("deletes its sealed key, its held environment and its folder", () =>
    inWorld(() =>
      Effect.gen(function* () {
        const { directory, id } = yield* addKeyAccount("zai", "Z.ai plan", "doomed-key");
        const vault = yield* Vault;
        const readKey = vault.withSecret(keyConnectorIdOf(id), accountKeyKind, (secret) =>
          Effect.succeed(Redacted.value(secret)),
        );
        expect(yield* readKey).toBe("doomed-key");
        expect(hasKeyEnvironment(directory)).toBe(true);
        yield* call({ _tag: "RemoveAccount", accountId: id });
        const gone = yield* Effect.flip(readKey);
        expect(gone).toBeInstanceOf(VaultFailure);
        expect(gone).toMatchObject({ kind: "Missing" });
        expect(hasKeyEnvironment(directory)).toBe(false);
        expect(existsSync(directory)).toBe(false);
      }),
    ),
  );
});
