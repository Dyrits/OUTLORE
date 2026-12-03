import type { LoreChangeKind, LoreChangeStatus, LoreKind, LoreOrigin, RealmId } from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, notFound } from "../core/index.ts";
import { type LoreEntryRow, originOf, type Placement, readLoreEntry } from "./lore.ts";
import { textProblemOf } from "./loreChanges.ts";
import { owner, threadActor } from "./loreHistory.ts";
import {
  correctLoreEntry,
  deleteLoreEntry,
  insertLoreEntry,
  insertOwnerLoreEntry,
  moveLoreEntry,
  pinLoreEntry,
  replaceLoreEntry,
  restoreLoreEntry,
} from "./loreStore.ts";

// Stored and wire names keep `intel` so existing data and agents still work: table and column names (`intels`, `intel_id`, ...).

// The owner's decisions on lore (scoped-intel, Correcting and deleting, Widening, Lore panel): approving or
// declining a thread's change awaiting approval, and editing, deleting, pinning, or restoring any lore.

/** One stored change awaiting the owner, with what applying it needs. */
type ChangeRow = {
  readonly kind: LoreChangeKind;
  readonly loreEntryId: string | null;
  readonly loreKind: LoreKind;
  readonly originEntry: number | null;
  readonly originExcerpt: string | null;
  readonly originFrom: string | null;
  readonly originKind: LoreOrigin["kind"] | null;
  readonly previousKind: LoreKind | null;
  readonly previousRealmId: string | null;
  readonly previousScope: Placement["scope"] | null;
  readonly previousThreadId: string | null;
  readonly previousWorkspaceId: string | null;
  /** The lore entry's text when the thread proposed the change: what the approval card shows; null for a save. */
  readonly previousText: string | null;
  readonly scope: Placement["scope"];
  readonly scopeRealmId: string | null;
  readonly scopeThreadId: string | null;
  readonly scopeWorkspaceId: string | null;
  readonly status: LoreChangeStatus;
  readonly text: string;
  readonly threadId: string;
};

/**
 * The owner approves or declines a change awaiting approval. A stale or unverifiable target cannot be approved;
 * the owner is told why and can decline the still-readable proposal. Callers run it in a transaction.
 */
export const resolveLoreChange = Effect.fnUntraced(function* (changeId: string, isApproved: boolean) {
  const sql = yield* SqlClient.SqlClient;
  const [change] = yield* sql<ChangeRow>`
      SELECT kind, intel_kind AS loreKind, status, intel_id AS loreEntryId, scope, scope_thread_id AS scopeThreadId,
        scope_workspace_id AS scopeWorkspaceId, scope_realm_id AS scopeRealmId, text, thread_id AS threadId, origin_kind AS originKind,
        origin_entry AS originEntry, origin_from AS originFrom, origin_excerpt AS originExcerpt,
        previous_text AS previousText, previous_kind AS previousKind, previous_scope AS previousScope,
        previous_thread_id AS previousThreadId, previous_workspace_id AS previousWorkspaceId,
        previous_realm_id AS previousRealmId
      FROM intel_changes WHERE id = ${changeId}`;
  if (change === undefined) return yield* notFound("No such change to lore.");
  if (change.status !== "Awaiting") return yield* invalid("This change was already decided.");
  const placement = {
    realmId: change.scopeRealmId,
    scope: change.scope,
    threadId: change.scopeThreadId,
    workspaceId: change.scopeWorkspaceId,
  };
  const target = change.loreEntryId === null ? null : yield* readLoreEntry(change.loreEntryId);
  const hasSnapshot = change.previousText !== null && change.previousScope !== null && change.previousKind !== null;
  const isCurrent =
    change.kind === "Save" ||
    (target !== null &&
      hasSnapshot &&
      target.text === change.previousText &&
      target.kind === change.previousKind &&
      target.scope === change.previousScope &&
      target.threadId === change.previousThreadId &&
      target.workspaceId === change.previousWorkspaceId &&
      target.realmId === change.previousRealmId);
  if (isApproved && !isCurrent) {
    return yield* invalid(
      hasSnapshot
        ? "This lore entry changed since the proposal. Decline this request and ask the thread to propose it again."
        : "This request predates the information needed to check it. Decline it and ask the thread to propose it again.",
    );
  }
  const isApplied = isApproved && isCurrent;
  const now = yield* Clock.currentTimeMillis;
  // An approved change is recorded in the lore entry's history as the thread's, with the owner's approval.
  const actor = threadActor(change.threadId);
  // Every change but Save acts on its target lore.
  const applyToTarget = {
    Forget: (loreEntry: LoreEntryRow) => deleteLoreEntry(loreEntry.id, actor, now),
    Replace: (loreEntry: LoreEntryRow) =>
      replaceLoreEntry(
        loreEntry.id,
        { kind: change.loreKind, origin: originOf(change), text: change.text },
        actor,
        now,
      ),
    Update: (loreEntry: LoreEntryRow) => {
      const isWidening =
        loreEntry.scope !== placement.scope ||
        loreEntry.threadId !== placement.threadId ||
        loreEntry.realmId !== placement.realmId;
      return isWidening
        ? moveLoreEntry(loreEntry.id, placement, change.text, "Widened", actor, now)
        : correctLoreEntry(loreEntry.id, change.text, actor, now);
    },
  } satisfies Record<Exclude<LoreChangeKind, "Save">, unknown>;
  if (isApplied) {
    if (change.kind === "Save") {
      const loreEntry = { kind: change.loreKind, origin: originOf(change), placement, text: change.text };
      const loreEntryId = yield* insertLoreEntry({ ...loreEntry, threadId: change.threadId }, now);
      yield* sql`UPDATE intel_changes SET intel_id = ${loreEntryId} WHERE id = ${changeId}`;
    } else if (target !== null) {
      yield* applyToTarget[change.kind](target);
    }
  }
  yield* sql`UPDATE intel_changes SET status = ${isApplied ? "Approved" : "Declined"}, resolved_at = ${now}
      WHERE id = ${changeId}`;
  return null;
});

/** Fails when there is no lore with that identifier. */
const requireLoreEntry = (loreEntryId: string) =>
  readLoreEntry(loreEntryId).pipe(
    Effect.flatMap((row) => (row === null ? notFound("No such lore entry.") : Effect.succeed(row))),
  );

/**
 * The owner saves lore at an active Realm's scope, as the Lore page offers; a Realm that is archived or gone is refused, and the entry rests on nothing and is saved by the owner. Callers run it in a transaction.
 */
export const saveLoreEntryByOwner = Effect.fnUntraced(function* (realmId: RealmId, kind: LoreKind, text: string) {
  const problem = textProblemOf(text);
  if (problem !== null) return yield* invalid(`Not saved: ${problem}.`);
  const sql = yield* SqlClient.SqlClient;
  const [realm] = yield* sql<{ readonly archivedAt: number | null }>`
    SELECT archived_at AS archivedAt FROM realms WHERE id = ${realmId}`;
  if (realm === undefined) return yield* notFound(`Realm ${realmId} not found.`);
  if (realm.archivedAt !== null) return yield* invalid("This Realm is archived: restore it before saving lore in it.");
  return yield* insertOwnerLoreEntry({
    kind,
    placement: { realmId, scope: "Realm", threadId: null, workspaceId: null },
    text,
  });
});

/** The owner corrects a lore entry's text. Callers run it in a transaction. */
export const editLoreEntryByOwner = Effect.fnUntraced(function* (loreEntryId: string, text: string) {
  const problem = textProblemOf(text);
  if (problem !== null) return yield* invalid(`Not saved: ${problem}.`);
  yield* requireLoreEntry(loreEntryId);
  yield* correctLoreEntry(loreEntryId, text, owner);
  return null;
});

/** The owner deletes a lore entry; changes awaiting approval on it go with it. Callers run it in a transaction. */
export const deleteLoreEntryByOwner = Effect.fnUntraced(function* (loreEntryId: string) {
  yield* requireLoreEntry(loreEntryId);
  yield* deleteLoreEntry(loreEntryId, owner);
  return null;
});

/** The owner pins a lore entry so it never fades, or unpins it. Callers run it in a transaction. */
export const pinLoreEntryByOwner = Effect.fnUntraced(function* (loreEntryId: string, isPinned: boolean) {
  yield* requireLoreEntry(loreEntryId);
  yield* pinLoreEntry(loreEntryId, isPinned);
  return null;
});

/** The owner makes a dormant or archived lore active again. Callers run it in a transaction. */
export const restoreLoreEntryByOwner = Effect.fnUntraced(function* (loreEntryId: string) {
  yield* requireLoreEntry(loreEntryId);
  yield* restoreLoreEntry(loreEntryId);
  return null;
});
