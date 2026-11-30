import { describe, expect, it } from "@effect/vitest";
import { type KeyProviderName, keyProviders } from "@outlore/contracts";
import { Effect } from "effect";
import type { Harness, PlanLimitsReport } from "../../src/core/index.ts";
import { claudeKeyEnvironmentOf, forgetKeyEnvironment } from "../../src/harness/index.ts";
import { addKeyAccount, inWorld, withHarnessAnswers } from "../fixtures/keyAccounts.ts";
import { call } from "../fixtures/service.ts";

// API key accounts (provider-accounts): the environment a key gives Claude Code, and the plan limits a key account never probes.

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
