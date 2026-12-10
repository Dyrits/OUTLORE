import type { RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient, type SqlError } from "effect/sql";
import { invalid, readSettings, type ServiceFailure } from "../core/index.ts";
import { type Runner, type RunnerChoice, runnerOf } from "../harness/index.ts";
import { chooseThreadRunner } from "./handover.ts";
import { isPendingDeliveryOf } from "./pendingMessages.ts";
import { resolvePlacementRealm } from "./questPlacement.ts";
import { resolveStartRunner } from "./startRunner.ts";
import { imageRefusalOf, readThreadRunner } from "./vision.ts";
import { findFolderOutpost } from "./workspaces.ts";

// Admitting an owner's message (message-attachments): the text must say something unless files come with it, and a
// runner that cannot read images refuses a message that carries them, before anything is recorded. The runner that is
// judged is the one the request names, written once per kind of request here.

type Readable = Pick<Runner, "accountId" | "harness" | "model">;

/** Reads the runner a request names, only when it carries files; null when there is none to judge. */
type RunnerRead = Effect.Effect<Readable | null, ServiceFailure | SqlError.SqlError, SqlClient.SqlClient>;

/** An owner's text that says something. */
export const nonBlank = (text: string): Effect.Effect<string, ServiceFailure> =>
  text.trim().length === 0 ? invalid("The message is empty.") : Effect.succeed(text);

/** The runner of an existing thread, null when it is gone. */
export const runnerOfThread = (threadId: string) => readThreadRunner(threadId);

/** The runner a thread opened beneath its parent would have: the parent's, with the owner's choices on top. */
export const runnerOfOpened = (parentThreadId: string, choice: RunnerChoice) =>
  readThreadRunner(parentThreadId).pipe(
    Effect.map((parent) => (parent === null ? null : runnerOf({ ...parent, effort: "default" }, choice))),
  );

/**
 * The runner a new quest would start on, by the rule that records it. `takeover` names where the quest goes when its
 * Realm's default Companion is to take over, and is null when the owner chose a Companion.
 */
export const runnerOfStarted = Effect.fnUntraced(function* (
  choice: RunnerChoice,
  takeover: { readonly realmId: RealmId | null; readonly workspacePath: string | null } | null,
) {
  const settings = yield* readSettings;
  if (takeover === null) return (yield* resolveStartRunner(settings, choice, null)).start;
  const outpostId = takeover.workspacePath === null ? null : yield* findFolderOutpost(takeover.workspacePath);
  const realmId = yield* resolvePlacementRealm(outpostId, takeover.realmId);
  return (yield* resolveStartRunner(settings, choice, realmId)).start;
});

/** Refuses attached images for a runner that cannot read them; a message without files is never refused. */
export const refuseUnreadableImages = Effect.fnUntraced(function* (
  attachmentIds: ReadonlyArray<string>,
  runner: RunnerRead,
) {
  if (attachmentIds.length === 0) return;
  const resolved = yield* runner;
  if (resolved === null) return;
  const reason = yield* imageRefusalOf(resolved);
  if (reason !== null) return yield* invalid(reason);
});

/** Admits an owner's text for the runner the request names: the text itself, or the refusal. */
export const admitOwnerText = Effect.fnUntraced(function* (
  text: string,
  attachmentIds: ReadonlyArray<string>,
  runner: RunnerRead,
) {
  const admitted = attachmentIds.length === 0 ? yield* nonBlank(text) : text;
  yield* refuseUnreadableImages(attachmentIds, runner);
  return admitted;
});

/** Refuses a runner that cannot read images waiting for the thread, including on a fallback. */
export const refuseWaitingImages = Effect.fnUntraced(function* (threadId: string, runner: Readable) {
  const sql = yield* SqlClient.SqlClient;
  const waiting = yield* sql<{ id: string }>`SELECT a.id FROM attachments a JOIN messages m ON m.id = a.message_id
      WHERE m.thread_id = ${threadId} AND ${isPendingDeliveryOf(sql)} LIMIT 1`;
  yield* refuseUnreadableImages(
    waiting.map((row) => row.id),
    Effect.succeed(runner),
  );
});

/** Admits a runner change only when that runner can read the thread's waiting images. */
export const admitRunnerChange = Effect.fnUntraced(function* (change: Parameters<typeof chooseThreadRunner>[0]) {
  yield* refuseWaitingImages(change.threadId, change);
  return yield* chooseThreadRunner(change);
});
