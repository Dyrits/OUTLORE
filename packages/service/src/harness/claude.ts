import type { ApprovalLevel, HarnessName } from "@outlore/contracts";
import { type Duration, Effect, Layer } from "effect";
import {
  type Containment,
  Harness,
  type HarnessAdapter,
  HarnessFailure,
  type PlanLimitsReport,
  reducedEnvironmentOf,
  startStreamJsonProcess,
  type TurnRequest,
} from "../core/index.ts";
import { type AccessOptions, accessArgsOf, baseArgsOf, isSandboxedOf, noTimeLimit } from "./claudeArgs.ts";
import { makeClaudeBackgroundState, observeClaudeBackground } from "./claudeEvents.ts";
import { probeClaudePlanLimits } from "./claudePlanLimits.ts";
import { type ClaudeConnection, claudeMessageContentOf, runClaudeTurn } from "./claudeTurn.ts";
import { accountEnvironmentOf } from "./harnessCatalog.ts";
import {
  type HarnessProtocol,
  makeHarnessProcesses,
  type PooledTurn,
  type ProcessSignals,
} from "./harnessProcesses.ts";
import { resolvedFolderOf, resolveStartFolder } from "./threadFolder.ts";
import { readClaudeVaultDenial, runClaudeVaultDenialLive } from "./vaultDenials.ts";
import { listThreadWorktrees } from "./worktrees.ts";

// Claude Code through `claude -p` in stream-json mode (ADR 0008; CHG-0027): one process per thread.

export { planLimitsOf } from "./claudePlanLimits.ts";

/** How the Claude Code adapter starts its harness. */
export type ClaudeOptions = AccessOptions & {
  /** How long a thread with running background work keeps its process; one hour by default. */
  readonly backgroundHold?: Duration.Input;
  /** The executable; `claude` on the PATH by default. */
  readonly command: string;
  /** How long an idle thread keeps its process. */
  readonly idleTimeout: Duration.Input;
  /** Arguments placed before Claude Code's own, used to run a stand-in script in checks. */
  readonly prefixArgs?: ReadonlyArray<string>;
};

/** The child's environment, signed in with the turn's account (provider-accounts). */
const childEnvironment = ({ configDirectory, keyAccount }: Pick<TurnRequest, "configDirectory" | "keyAccount">) =>
  reducedEnvironmentOf(
    {
      ...accountEnvironmentOf("claude", configDirectory),
      ...keyAccount?.environment,
      MCP_TOOL_TIMEOUT: String(noTimeLimit),
    },
    // A key goes only where its account says: the host's own endpoint, which a key account's environment does not always set, never receives it. A sign-in account keeps the host's endpoint.
    keyAccount === null ? [] : ["ANTHROPIC_BASE_URL"],
  );

/** What a changed level, set of permissions, set of workspace instructions, model, effort, folder, or account restarts the process over, whatever turn asks (the connector tools are apart: a wake may run beside them). */
const wakeKeyPartsOf = (
  request: TurnRequest,
  options: ClaudeOptions,
  launched?: {
    readonly accessArgs: ReadonlyArray<string>;
    readonly keyVersion: number | null;
    readonly resolvedFolder: string;
  },
) => [
  launched === undefined
    ? accessArgsOf(request.access, request.context, options, listThreadWorktrees(request))
    : launched.accessArgs,
  // The tools are listed when the process starts, so a change of Code Mode restarts it.
  request.access.isUsingCodeMode,
  request.configDirectory,
  // An API key account's key is in the process's environment from its start: a replaced key restarts it. Only a version number joins the key.
  // The version held now, not the one the turn captured: a key replaced while the turn waited still restarts a kept one.
  launched === undefined ? (request.keyAccount?.readCurrent()?.version ?? null) : launched.keyVersion,
  request.cwd,
  // Where the folder really points: a link pointed elsewhere restarts the process, whose start checks it again.
  launched === undefined ? resolvedFolderOf(request.cwd) : launched.resolvedFolder,
  request.effort,
  request.model,
];

/** Claude Code's protocol: a user message per turn, read until its result. */
const claudeProtocolOf = (
  options: ClaudeOptions,
  reports: Map<string, PlanLimitsReport>,
): HarnessProtocol<ClaudeConnection> => ({
  interrupt: (connection) =>
    Effect.sync(() => {
      connection.process.write({
        request: { subtype: "interrupt" },
        request_id: crypto.randomUUID(),
        type: "control_request",
      });
      return true;
    }),

  // A changed level, set of permissions, set of workspace instructions, model, effort, folder, or account restarts the process, resuming its conversation; the journal and lore ride on the turn's message instead.
  restartKeyOf: (request) =>
    JSON.stringify([
      // The connector tools it may run unasked and lists are listed when the process starts (connectors blueprint, Open: tool listing at a turn's start).
      request.access.connectorTools,
      ...wakeKeyPartsOf(request, options),
    ]),

  runTurn: (connection: ClaudeConnection, request: TurnRequest, turn: PooledTurn) =>
    runClaudeTurn(connection, request, turn, reports),

  start: Effect.fnUntraced(function* (request: TurnRequest, signals: ProcessSignals) {
    // A thread folder that is a link asks the owner; allowed, Claude Code starts where it really points, under its own sandbox, which then writes there (threadFolder.ts).
    const cwd = yield* resolveStartFolder(request, "Claude Code");
    // Resolved before the process starts, as the next turn resolves it: a link retargeted afterwards still differs, and a
    // folder below a linked one does not differ every turn.
    const resolvedFolder = resolvedFolderOf(cwd);
    // Re-read after folder approval: a key replaced while waiting must be what launches, and a dropped key launches nothing.
    const keyAccount = request.keyAccount === null ? null : request.keyAccount.readCurrent();
    if (request.keyAccount !== null && keyAccount === null)
      return yield* new HarnessFailure({
        reason: "Claude Code did not start: this account's API key is no longer available.",
      });
    const isResuming = request.sessionId !== null;
    const sessionId = request.sessionId ?? crypto.randomUUID();
    const background = makeClaudeBackgroundState();
    const accessArgs = accessArgsOf(request.access, request.context, options, listThreadWorktrees(request));
    const process = yield* startStreamJsonProcess({
      args: [
        ...(options.prefixArgs ?? []),
        ...baseArgsOf(request.access.unaskedTools),
        ...accessArgs,
        ...(isResuming ? ["--resume", sessionId] : ["--session-id", sessionId]),
        ...(request.model === "default" ? [] : ["--model", request.model]),
        ...(request.effort === "default" ? [] : ["--effort", request.effort]),
      ],
      command: options.command,
      cwd,
      // The folder it was started in, as a shell it starts takes it.
      env: { ...childEnvironment({ configDirectory: request.configDirectory, keyAccount }), PWD: cwd },
      label: "Claude Code",
      // Between turns nothing reads the process: a background task ending wakes Claude Code, which then works on its own, and the pool asks for a turn so that work is recorded and its commands may run.
      observe: (message) => {
        const change = observeClaudeBackground(background, message);
        if (change === "tasks") signals.backgroundWork(background.tasks);
        else if (change === "wake") signals.resume();
      },
      // Between turns nothing reads the process either: its own exit tells the pool, which abandons its background work.
      onExited: signals.exited,
    });
    // Record the exact access args, folder, and key version this process launched with, never a later filesystem read.
    const launched = wakeKeyPartsOf(request, options, {
      accessArgs,
      keyVersion: keyAccount?.version ?? null,
      resolvedFolder,
    });
    return {
      background,
      billing: "Unknown",
      close: process.close,
      hasBackgroundWake: () => background.hasBackgroundWake,
      hasBackgroundWork: () => background.tasks.length > 0,
      hasExited: process.hasExited,
      isKeyAccount: request.keyAccount !== null,
      lastTotalCost: 0,
      process,
      restartKey: JSON.stringify([request.access.connectorTools, ...launched]),
      sessionId,
      wakeKey: JSON.stringify(launched),
    } satisfies ClaudeConnection;
  }),

  // A user message written mid-turn joins it after the current tool call; its uuid comes back in the echo once taken in (probe of 2026-11-06, Claude Code 2.1.302).
  steer: (connection, message) =>
    claudeMessageContentOf(message.text, message.images).pipe(
      Effect.map((content) => {
        connection.process.write({ message: { content, role: "user" }, type: "user", uuid: message.id });
        return true;
      }),
      Effect.catch(() => Effect.succeed(false)),
    ),

  // A wake keeps its process when only the connector snapshot changed (CHG-0861): each connector tool asks in the gateway, and a wake has no prompt to restart the process with. Every other part still ends it.
  wakeKeyOf: (request) => JSON.stringify(wakeKeyPartsOf(request, options)),
});

/**
 * The Claude Code adapter, whose processes close with the scope that made it.
 * Its plan limits come from the `rate_limit_event` of the account's latest turn; an account with none yet is probed once per run.
 */
export const makeClaudeHarness = Effect.fnUntraced(function* (options: ClaudeOptions) {
  const reports = new Map<string, PlanLimitsReport>();
  const probed = new Set<string>();
  const adapter = yield* makeHarnessProcesses(claudeProtocolOf(options, reports), options);
  // Never given a key account's folder: a probe is a real turn, billed to the key with it and unsigned without it (work/planLimits.ts skips them).
  const readPlanLimits = (_harness: unknown, configDirectory: string | null) => {
    const key = configDirectory ?? "";
    const known = reports.get(key);
    if (known !== undefined) return Effect.succeed<PlanLimitsReport | null>(known);
    if (probed.has(key)) return Effect.succeed<PlanLimitsReport | null>(null);
    probed.add(key);
    return probeClaudePlanLimits(options, configDirectory).pipe(
      Effect.tap((report) => Effect.sync(() => report !== null && reports.set(key, report))),
      // A failed probe is tried again after the caller's wait.
      Effect.tapError(() => Effect.sync(() => probed.delete(key))),
    );
  };
  // Claude Code runs its commands in its own sandbox at the default level, unless the host cannot start one (core/sandbox.ts); at "Also commands and edits" it runs without it, and every prompt asks as for an unprotected harness.
  const containmentOf = (_harness: unknown, level: ApprovalLevel): Containment =>
    isSandboxedOf(level, options) ? "Sandboxed" : "Unprotected";
  const readVaultDenial = (harness: HarnessName, folder: string) => readClaudeVaultDenial(options, harness, folder);
  const runVaultDenialLive = (harness: HarnessName, folder: string) =>
    runClaudeVaultDenialLive(options, harness, folder);
  return { ...adapter, containmentOf, readPlanLimits, readVaultDenial, runVaultDenialLive } satisfies HarnessAdapter;
});

/** Runs each thread in one long-lived `claude -p` stream-json process (CHG-0027). */
export const claudeHarnessLayer = (options: ClaudeOptions) => Layer.effect(Harness, makeClaudeHarness(options));
