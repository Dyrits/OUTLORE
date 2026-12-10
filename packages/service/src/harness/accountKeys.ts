import { type KeyProviderName, keyProviders } from "@outlore/contracts";

// API key accounts (provider-accounts): the environment a key account adds to Claude Code's process.

/**
 * The environment that points Claude Code at a provider with the account's key.
 * - Anthropic's own API takes the key as `ANTHROPIC_API_KEY`; every other provider takes it as `ANTHROPIC_AUTH_TOKEN` beside its endpoint, with the other credential variable emptied so an inherited key is never sent beside it (as T3 Code and OpenBot do).
 * - Claude Code's own scrub keeps the key out of the commands it runs (`CLAUDE_CODE_SUBPROCESS_ENV_SCRUB`).
 * - A third-party endpoint maps Claude's three model families onto the provider's models, so a background call to the small model never names one the endpoint does not know.
 */
export const claudeKeyEnvironmentOf = (
  provider: KeyProviderName,
  key: string,
  modelIds: ReadonlyArray<string>,
): Readonly<Record<string, string>> => {
  const { baseUrl } = keyProviders[provider];
  const main = modelIds[0];
  const small = modelIds[1] ?? main;
  return {
    ...(baseUrl === null
      ? { ANTHROPIC_API_KEY: key, ANTHROPIC_AUTH_TOKEN: "" }
      : {
          ANTHROPIC_API_KEY: "",
          ANTHROPIC_AUTH_TOKEN: key,
          ANTHROPIC_BASE_URL: baseUrl,
          API_TIMEOUT_MS: "3000000",
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          ...(main === undefined
            ? {}
            : {
                ANTHROPIC_DEFAULT_HAIKU_MODEL: small ?? main,
                ANTHROPIC_DEFAULT_OPUS_MODEL: main,
                ANTHROPIC_DEFAULT_SONNET_MODEL: main,
              }),
        }),
    CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
  };
};
