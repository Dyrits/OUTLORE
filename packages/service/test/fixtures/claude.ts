import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Duration, Effect, Layer } from "effect";
import { afterEach } from "vitest";
import type { ConnectorGateway } from "../../src/connectors/index.ts";
import { Harness } from "../../src/core/index.ts";
import { claudeHarnessLayer, serviceLayer } from "../../src/index.ts";
import type { KeyCustody } from "../../src/vault/index.ts";
import { temporary } from "./service.ts";

/** The Claude Code stand-in script the tests run in place of the installed claude. */
export const standIn = join(import.meta.dirname, "stand-in-claude.mjs");

/** A stand-in reply without the turn's note (journal, lore, budget) that precedes the messages. */
export const withoutNote = (text: string | undefined) => text?.replace(/ to: [\s\S]*?\n---\n\n/, " to: ") ?? "";

afterEach(() => {
  delete process.env.STAND_IN_MODE;
  delete process.env.STAND_IN_COST;
  delete process.env.STAND_IN_API_KEY_SOURCE;
  delete process.env.STAND_IN_MCP_STATUS;
  delete process.env.STAND_IN_MODEL;
  delete process.env.STAND_IN_INPUT;
  delete process.env.STAND_IN_CONTEXT_WINDOW;
  delete process.env.STAND_IN_COMPACT;
  delete process.env.ANTHROPIC_BASE_URL;
});

/**
 * The adapter, with the Vault's folder denial reported verified when a test gives key holders: the adapter's own probe starts the command, which the stand-in never answers as a probe, and a Vault asks it before it stores a key.
 */
const verifiedVault = (adapter: Layer.Layer<Harness>, isVerified: boolean) =>
  isVerified
    ? Layer.effect(
        Harness,
        Effect.gen(function* () {
          const harness = yield* Harness;
          return Harness.of({
            ...harness,
            readVaultDenial: (name) =>
              Effect.succeed({ harness: name, reason: "Verified by a check.", status: "Verified" }),
          });
        }),
      ).pipe(Layer.provide(adapter))
    : adapter;

/** A service whose Claude Code adapter runs the stand-in on the current runtime. */
export const withClaude = (
  options: {
    backgroundHold?: Duration.Input;
    connectorGateway?: Layer.Layer<ConnectorGateway>;
    idleTimeout?: Duration.Input;
    /** Key holders for the Vault, as a test of API key accounts gives its own. */
    keyCustodies?: ReadonlyArray<KeyCustody>;
    sandboxProblem?: string;
    /** The scratch root, as a test of folders below a link gives its own. */
    scratchRoot?: string;
  } = {},
) => {
  const directory = temporary("outlore-claude-");
  const log = join(directory, "starts.jsonl");
  process.env.STAND_IN_LOG = log;
  const layer = serviceLayer({
    ...(options.connectorGateway === undefined ? {} : { connectorGateway: options.connectorGateway }),
    filename: join(directory, "outlore.sqlite"),
    ...(options.keyCustodies === undefined ? {} : { keyCustodies: options.keyCustodies }),
    harness: verifiedVault(
      claudeHarnessLayer({
        ...(options.backgroundHold === undefined ? {} : { backgroundHold: options.backgroundHold }),
        command: process.execPath,
        idleTimeout: options.idleTimeout ?? "10 minutes",
        prefixArgs: [standIn],
        sandboxProblem: options.sandboxProblem ?? null,
        userSettingsPath: join(directory, "no-settings.json"),
      }),
      options.keyCustodies !== undefined,
    ),
    homeFolder: directory,
    scratchRoot: options.scratchRoot ?? join(directory, "missions"),
  });
  const starts = (): Array<{
    pid: number;
    args: string[];
    baseUrl: string | null;
    cwd: string;
    env: string[];
    token: string | null;
  }> => {
    try {
      return readFileSync(log, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
    } catch {
      return [];
    }
  };
  return { directory, layer, starts };
};
