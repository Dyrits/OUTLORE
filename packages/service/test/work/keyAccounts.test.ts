import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { type HarnessInfo, type KeyProviderName, keyProviders } from "@outlore/contracts";
import { Effect, Layer, Redacted } from "effect";
import { Harness, type PlanLimitsReport } from "../../src/core/index.ts";
import { keyEnvironmentOf } from "../../src/harness/accountKeys.ts";
import {
  claudeKeyEnvironmentOf,
  fakeHarnessLayer,
  fakeHarnessToolsLayer,
  forgetKeyEnvironment,
  hasKeyEnvironment,
} from "../../src/harness/index.ts";
import { serviceLayer } from "../../src/index.ts";
import { Vault, VaultFailure } from "../../src/vault/index.ts";
import { accountKeyKind, keyConnectorIdOf } from "../../src/work/accountKeys.ts";
import { AccountsRoot } from "../../src/work/threads.ts";
import { call, temporary } from "../fixtures/service.ts";
import { distinctiveSecret, fakeCustody } from "../fixtures/vault.ts";

// API key accounts (provider-accounts): a key is sealed in the Vault, the store holds only the provider and the model
// names, the account reads as signed in while its key is readable, and removing the account removes the key.

const inWorld = <A, E, R>(
  body: (custody: ReturnType<typeof fakeCustody>) => Effect.Effect<A, E, R>,
  options: {
    readonly custody?: ReturnType<typeof fakeCustody>;
    readonly harness?: Layer.Layer<Harness>;
    readonly harnessTools?: ReturnType<typeof fakeHarnessToolsLayer>;
  } = {},
) =>
  Effect.gen(function* () {
    const directory = temporary("outlore-keyaccounts-");
    const custody = options.custody ?? fakeCustody();
    const layer = serviceLayer({
      filename: join(directory, "store.sqlite"),
      harness: options.harness ?? fakeHarnessLayer("10 millis"),
      ...(options.harnessTools === undefined ? {} : { harnessTools: options.harnessTools }),
      homeFolder: directory,
      keyCustodies: [custody],
      scratchRoot: join(directory, "missions"),
    });
    return yield* body(custody).pipe(Effect.provide(layer));
  });

/** The fake harness with its Vault-folder denial and plan-limit reads changed; the rest is the scripted fake. */
const withHarnessAnswers = (answers: {
  readonly readPlanLimits?: Harness["Service"]["readPlanLimits"];
  readonly readVaultDenial?: NonNullable<Harness["Service"]["readVaultDenial"]>;
}) =>
  Layer.effect(
    Harness,
    Effect.gen(function* () {
      const fake = yield* Harness;
      return Harness.of({ ...fake, ...answers });
    }),
  ).pipe(Layer.provide(fakeHarnessLayer("10 millis")));

/** Adds a key account and gives its id and the folder its key environment is held under. */
const addKeyAccount = (provider: KeyProviderName, label: string, key: string, models?: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const added = yield* call({
      _tag: "AddKeyAccount",
      key: Redacted.make(key),
      label,
      ...(models === undefined ? {} : { models }),
      provider,
    });
    const id = claudeAccountOf(added.harnesses, label)?.id;
    if (id === null || id === undefined) return yield* Effect.die("the account was added");
    return { directory: join(yield* AccountsRoot, id), id, listed: added };
  });

const claudeOf = (harnesses: ReadonlyArray<HarnessInfo>) => harnesses.find((harness) => harness.name === "claude");

const claudeAccountOf = (harnesses: ReadonlyArray<HarnessInfo>, label: string) =>
  claudeOf(harnesses)?.accounts.find((candidate) => candidate.label === label);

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

describe("the environment of a key account", () => {
  it("sends Anthropic's own key as ANTHROPIC_API_KEY and empties the other credential", () => {
    expect(claudeKeyEnvironmentOf("anthropic", "sk-ant", [])).toEqual({
      ANTHROPIC_API_KEY: "sk-ant",
      ANTHROPIC_AUTH_TOKEN: "",
      CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
    });
  });

  it.each(["zai", "kimi", "deepseek", "minimax", "qwen"] as const satisfies ReadonlyArray<KeyProviderName>)(
    "points Claude Code at %s's endpoint with the key as a token, and maps its model families onto the provider's models",
    (provider) => {
      const models = keyProviders[provider].models.map((model) => model.id);
      const environment = claudeKeyEnvironmentOf(provider, "the-key", models);
      expect(environment).toMatchObject({
        ANTHROPIC_API_KEY: "",
        ANTHROPIC_AUTH_TOKEN: "the-key",
        ANTHROPIC_BASE_URL: keyProviders[provider].baseUrl,
        ANTHROPIC_DEFAULT_OPUS_MODEL: models[0],
        ANTHROPIC_DEFAULT_SONNET_MODEL: models[0],
        CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
      });
      expect(environment.ANTHROPIC_DEFAULT_HAIKU_MODEL).toBe(models[1] ?? models[0]);
    },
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

describe("the plan limits of a key account", () => {
  it.live("are never probed, which would be a real turn on the key, even when no key is held yet", () => {
    const probed: Array<string | null> = [];
    const readPlanLimits: Harness["Service"]["readPlanLimits"] = (_harness, configDirectory) =>
      Effect.sync(() => {
        probed.push(configDirectory);
        return null satisfies PlanLimitsReport | null;
      });
    return inWorld(
      () =>
        Effect.gen(function* () {
          const { directory } = yield* addKeyAccount("zai", "Z.ai plan", "probe-key");
          // A start of the host: the budgets are read before any list has read the key from the Vault.
          forgetKeyEnvironment(directory);
          yield* call({ _tag: "ReadAccountBudgets" });
          yield* Effect.sleep("100 millis");
          yield* call({ _tag: "ReadAccountBudgets" });
          yield* Effect.sleep("100 millis");
          // The computer's own Claude Code sign-in is read, so the probe itself runs; the key account's folder never is.
          expect(probed).toContain(null);
          expect(probed).not.toContain(directory);
        }),
      { harness: withHarnessAnswers({ readPlanLimits }) },
    );
  });
});

describe("the environment of an OpenRouter key account", () => {
  it("points Claude Code at OpenRouter with the key as a token and maps the three families onto the named models", () => {
    const environment = claudeKeyEnvironmentOf("openrouter", "sk-or-1", [
      "moonshotai/kimi-k3.1-pro",
      "deepseek/deepseek-v4-flash",
    ]);
    expect(environment).toEqual({
      ANTHROPIC_API_KEY: "",
      ANTHROPIC_AUTH_TOKEN: "sk-or-1",
      ANTHROPIC_BASE_URL: keyProviders.openrouter.baseUrl,
      ANTHROPIC_DEFAULT_HAIKU_MODEL: "deepseek/deepseek-v4-flash",
      ANTHROPIC_DEFAULT_OPUS_MODEL: "moonshotai/kimi-k3.1-pro",
      ANTHROPIC_DEFAULT_SONNET_MODEL: "moonshotai/kimi-k3.1-pro",
      API_TIMEOUT_MS: "3000000",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
    });
  });

  it("maps every family onto its one model when only one is named", () => {
    const environment = claudeKeyEnvironmentOf("openrouter", "sk-or-1", ["moonshotai/kimi-k3.1-pro"]);
    expect(environment).toMatchObject({
      ANTHROPIC_DEFAULT_HAIKU_MODEL: "moonshotai/kimi-k3.1-pro",
      ANTHROPIC_DEFAULT_OPUS_MODEL: "moonshotai/kimi-k3.1-pro",
      ANTHROPIC_DEFAULT_SONNET_MODEL: "moonshotai/kimi-k3.1-pro",
    });
  });
});
