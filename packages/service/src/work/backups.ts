import type { BackupCompanion } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { changed } from "../command/index.ts";
import { notFound, readSettings } from "../core/index.ts";
import { checkBackups } from "../harness/index.ts";
import { isNotBeingDeletedOf } from "../quests/index.ts";

// Backup Companions (thread-panel, Backups): the Companions a thread falls back to, in order, when a turn fails; the
// walk through them is the fallback chain (fallbackChain.ts).

/** Saves a thread's backups; the failure chain starts over. Each account must exist and belong to its harness. */
export const setThreadBackups = Effect.fnUntraced(function* (
  threadId: string,
  backups: ReadonlyArray<BackupCompanion>,
) {
  const sql = yield* SqlClient.SqlClient;
  const [thread] = yield* sql<{
    id: string;
  }>`SELECT id FROM threads WHERE id = ${threadId} AND ${isNotBeingDeletedOf(sql, "threads")}`;
  if (thread === undefined) return yield* notFound("No such thread.");
  yield* checkBackups(backups);
  yield* sql`UPDATE threads SET backups = ${JSON.stringify(backups)}, backup_step = 0 WHERE id = ${threadId}`;
  return changed(null);
});

/** Saves the backups a card named for the quest it opened, a refusal rolling back the quest too; a card naming none, or the Workshop's own default list, leaves the list the quest started with. */
export const setCardBackups = Effect.fnUntraced(function* (
  threadId: string | null,
  backups: ReadonlyArray<BackupCompanion> | undefined,
) {
  const { backups: defaults } = yield* readSettings;
  if (threadId === null || backups === undefined || JSON.stringify(backups) === JSON.stringify(defaults)) return;
  yield* setThreadBackups(threadId, backups);
});

/** The failure chain starts over: a turn completed, or the owner chose a runner. */
export const resetBackupStep = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET backup_step = 0 WHERE id = ${threadId} AND backup_step != 0`;
});
