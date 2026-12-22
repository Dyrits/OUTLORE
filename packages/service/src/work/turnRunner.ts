import { Clock, Effect, Match } from "effect";
import type { SqlClient, SqlError } from "effect/sql";
import {
  type Changes,
  type Endpoints,
  Harness,
  type HarnessEvent,
  type ImageAttachment,
  type PriceTable,
  readSettings,
  reportedChangeOf,
} from "../core/index.ts";
import {
  type HarnessTools,
  harnessFacts,
  qualifiedToolNameOf,
  removedAccountReasonOf,
  toolServerName,
} from "../harness/index.ts";
import type { Vault } from "../vault/index.ts";
import type { AccountsRoot } from "./accountsRoot.ts";
import type { Approvals } from "./approvals.ts";
import { readApprovalTerms } from "./approvalTerms.ts";
import { askOwnerFor } from "./askOwner.ts";
import type { StoredAttachment } from "./attachments.ts";
import type { BackgroundWork } from "./backgroundWork.ts";
import type { CommandRunner } from "./commands.ts";
import { mightMoveFolder } from "./folderMoves.ts";
import { isSessionOfThread, readConversationSoFar, readInterruptedConversation } from "./handover.ts";
import type { HeldAccountKeys } from "./heldAccountKeys.ts";
import { readAccountLaunch } from "./providerAccount.ts";
import type { RecordedWakes } from "./recordedWakes.ts";
import { type GivenParts, prepareStartingContext } from "./startingContext.ts";
import { unaskedToolNamesOf } from "./threadToolAccess.ts";
import type { Admitted } from "./turnAdmission.ts";
import type { TurnScopes } from "./turnScopes.ts";
import {
  completeTurn,
  deliverSteered,
  recordTurnFailure,
  saveTurnActivity,
  saveTurnFolderMove,
  saveTurnNotice,
  saveTurnReply,
} from "./turns.ts";
import type { ScratchRoot } from "./workspaces.ts";

// One admitted turn of a thread, from its preparation to its recorded end (thread-messaging, thread-tree): the part of
// the Threads layer that talks to the harness.

/** The services a step of the layer runs over: the store, the change feed, and the roots the layer was built with. */
export type LayerServices =
  | SqlClient.SqlClient
  | Changes
  | PriceTable
  | ScratchRoot
  | HarnessTools
  | AccountsRoot
  | HeldAccountKeys
  | BackgroundWork
  // A halt inside a turn's step, such as at a reached budget, retires the thread's harness process.
  | Harness;

/** What a turn runs with, taken from the Threads layer that owns the thread's state. */
export type TurnRunnerDependencies = {
  readonly accountsRoot: string;
  readonly approvals: Approvals["Service"];
  readonly backgroundWork: BackgroundWork["Service"];
  readonly changes: Changes["Service"];
  readonly commands: Pick<CommandRunner, "run">;
  readonly endpoints: Endpoints["Service"];
  readonly harness: Harness["Service"];
  readonly imagesOf: (files: ReadonlyArray<StoredAttachment>) => ReadonlyArray<ImageAttachment>;
  readonly isCurrent: (turnId: string) => Effect.Effect<boolean, SqlError.SqlError>;
  readonly local: <A, E, R extends LayerServices | RecordedWakes>(
    step: Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E, Exclude<R, LayerServices>>;
  readonly publishDraft: (threadId: string, text: string) => Effect.Effect<unknown>;
  readonly scratchRoot: string;
  /** What a turn holds while it runs, opened for it and released when it ends. */
  readonly scopes: TurnScopes;
  readonly sql: SqlClient.SqlClient;
  /** The Vault, which holds an API key account's key until a turn on that account starts. */
  readonly vault: Vault["Service"];
};

/** Makes the step that runs one admitted turn through the harness and records how it ended. */
export const makeTurnRunner = (dependencies: TurnRunnerDependencies) => {
  const {
    accountsRoot,
    approvals,
    commands,
    endpoints,
    harness,
    imagesOf,
    isCurrent,
    local,
    publishDraft,
    scratchRoot,
    scopes,
    sql,
    vault,
  } = dependencies;
  // What each thread's session was last given of lore and the journal. Kept in memory, so a restart gives them again.
  const sessions = new Map<string, GivenParts & { readonly sessionId: string }>();
  const runAdmitted = Effect.fnUntraced(function* (
    threadId: string,
    turn: Admitted,
    awaitSettlement: Effect.Effect<void>,
  ): Effect.fn.Return<true | null | undefined, unknown> {
    // Bound first, before any setup step: a harness change after this point abandons what the turn reports, even if the thread later returns to this harness.
    const backgroundEpoch = dependencies.backgroundWork.epochOf(threadId);
    if (!(yield* isCurrent(turn.turnId))) return;
    const removed = yield* local(removedAccountReasonOf(turn));
    if (removed !== null) {
      return yield* commands.run(local(recordTurnFailure(threadId, turn, removed, false))).pipe(Effect.orDie);
    }
    const { shouldStreamReplies, shouldUseCodeMode } = yield* local(readSettings);
    const terms = yield* local(readApprovalTerms(threadId, turn.harness).pipe(Effect.provideService(Harness, harness)));
    // Forgotten until this turn ends well: a turn that fails or is stopped may not have reached the session.
    const held = sessions.get(threadId);
    sessions.delete(threadId);
    // A harness that does not report compacting may have dropped what it was given.
    const { canCompactItself: reportsCompaction } = harnessFacts[turn.harness];
    const stillHeld = reportsCompaction && held !== undefined && held.sessionId === turn.sessionId ? held : null;
    const { context, cwd, isInWorkspace, note, given } = yield* local(prepareStartingContext(threadId, stillHeld));
    let hasCompacted = false;
    // A new session gets the whole conversation; a harness that drops interrupted input from a resumed session gets it replayed.
    const interrupted =
      turn.sessionId !== null && !harnessFacts[turn.harness].canResumeInterruptedInput
        ? yield* local(readInterruptedConversation(threadId, turn.turnId, turn.model))
        : null;
    const history =
      turn.sessionId === null
        ? yield* local(readConversationSoFar(threadId, turn.turnId, turn.model))
        : (interrupted?.text ?? null);
    const mcpUrl = yield* endpoints.urlFor(threadId);
    const onEvent = (event: HarnessEvent) =>
      Match.valueTags(event, {
        Background: (background) =>
          Effect.gen(function* () {
            const now = yield* Clock.currentTimeMillis;
            // A turn of a harness the owner has since left no longer reports work for the thread.
            if (!(yield* local(isSessionOfThread(threadId, turn)).pipe(Effect.orDie))) return;
            const update = dependencies.backgroundWork.set(threadId, background.tasks, now, backgroundEpoch);
            if (update.hasChanged) yield* dependencies.changes.publishTopics(["work"]);
          }),
        Delivered: (delivered) => commands.run(local(deliverSteered(turn, delivered.messageId))).pipe(Effect.orDie),
        Draft: (written) =>
          shouldStreamReplies ? publishDraft(threadId, written.text).pipe(Effect.asVoid) : Effect.void,
        Notice: (notice) => {
          if (notice.isCompaction) hasCompacted = true;
          return commands.run(local(saveTurnNotice(threadId, turn, notice.text))).pipe(Effect.orDie);
        },
        Reply: (reply) =>
          commands
            .run(local(saveTurnReply(threadId, turn, reply.text, reply.model ?? null, reply.usage ?? null)))
            .pipe(Effect.andThen(publishDraft(threadId, "")), Effect.orDie),
        ToolCall: (call) =>
          Effect.gen(function* () {
            const change = call.fileEdit === undefined ? null : reportedChangeOf(call.fileEdit);
            yield* commands.run(local(saveTurnActivity(threadId, turn, call.id, call.toolName, call.input, change)));
            // A thread in a workspace may move its shell into a worktree; the scratch folder has none to move to.
            if (isInWorkspace && mightMoveFolder(call.toolName, call.input))
              yield* commands.run(local(saveTurnFolderMove(threadId, turn, cwd, call.toolName, call.input)));
          }).pipe(Effect.orDie),
      });
    if (!(yield* isCurrent(turn.turnId))) return;
    // The turn's scope holds what it needs while it runs, and releases it however it ends: its code mode, its snapshot of
    // the connector tools it is offered, its place among the thread's running turns, and what the owner allowed once in it.
    // connectorTools always carries the snapshot so a kept harness process restarts and re-lists run_code when connectors change under Code Mode, while unaskedTools names individual connector tools only when Code Mode is off (connectors specification).
    // A turn that cannot launch fails, and may fall back to a backup Companion.
    const launch = yield* local(readAccountLaunch(vault, accountsRoot, turn.accountId)).pipe(Effect.orDie);
    const { problem } = launch;
    if (problem !== null) {
      // Recorded apart from this turn's fiber: a backup Companion's turn it wakes replaces this fiber in the thread's fiber map, which would interrupt the new turn's start along with it.
      yield* Effect.forkDetach(commands.run(local(recordTurnFailure(threadId, turn, problem))).pipe(Effect.orDie));
      return;
    }
    const { outcome, scope } = yield* Effect.gen(function* () {
      const scope = yield* scopes.open({ isUsingCodeMode: shouldUseCodeMode, threadId, turnId: turn.turnId });
      const { snapshot } = scope;
      const directConnectorTools = shouldUseCodeMode ? [] : snapshot;
      const outcome = yield* harness
        .runTurn({
          access: {
            ...terms,
            connectorTools: snapshot,
            isInWorkspace,
            isUsingCodeMode: shouldUseCodeMode,
            mcpUrl,
            unaskedTools: [
              ...unaskedToolNamesOf(toolServerName, shouldUseCodeMode),
              // Claude Code runs only the tools it is told; each connector tool asks for itself in the gateway.
              ...directConnectorTools.map((name) => qualifiedToolNameOf(toolServerName, name)),
            ],
          },
          askOwner: askOwnerFor(approvals, sql, threadId, scope.runKey, commands),
          awaitSettlement,
          configDirectory: launch.configDirectory,
          context,
          conversationSoFar: local(readConversationSoFar(threadId, turn.turnId, turn.model)).pipe(Effect.orDie),
          cwd,
          effort: turn.effort,
          folderRoot: isInWorkspace ? cwd : scratchRoot,
          harness: turn.harness,
          images: imagesOf([...(interrupted?.attachments ?? []), ...turn.attachments]),
          ...(turn.isBackgroundWake ? { isBackgroundWake: true } : {}),
          keyAccount: launch.keyAccount,
          model: turn.model,
          note: history === null ? note : `${history}\n\n${note}`,
          onEvent,
          runKey: scope.runKey,
          sessionId: turn.sessionId,
          text: turn.messages.join("\n\n"),
          threadId,
        })
        .pipe(Effect.result);
      return { outcome, scope };
    }).pipe(Effect.scoped);
    yield* publishDraft(threadId, "");
    if (outcome._tag === "Failure") {
      return yield* commands.run(local(recordTurnFailure(threadId, turn, outcome.failure.reason))).pipe(Effect.orDie);
    }
    yield* commands.run(local(completeTurn(threadId, turn, outcome.success, scope))).pipe(Effect.orDie);
    const { isInterrupted, sessionId } = outcome.success;
    // A background wake sends the session no message, so it holds only what it held before.
    const reached = turn.isBackgroundWake ? stillHeld : given;
    if (reportsCompaction && !hasCompacted && !isInterrupted && sessionId !== null && reached !== null)
      sessions.set(threadId, { ...reached, sessionId });
    return true;
  });

  return runAdmitted;
};
