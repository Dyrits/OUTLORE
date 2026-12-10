import type { RealmId, WorkspaceId } from "@outlore/contracts";
import type { SqlClient } from "effect/sql";
import { isErrandShownOf, isNotBeingDeletedOf, isQuestKindOf, isQuestStandingOf } from "./questVisibility.ts";

// Whose requests wait on the owner, as one definition for both places that list them: the Inbox of a Realm
// (attentionItems.ts) and the requests an Outpost's or the Borderlands' Channel gathers (channelRequests.ts). Each
// condition needs the quest `m` and its Outpost `w` (joined with LEFT JOIN) in the query.

/** Whether quest `m` is in the Realm and its Outpost, if it has one, is not archived. */
export const isInRealmViewOf = (sql: SqlClient.SqlClient, realmId: RealmId) =>
  sql`m.realm_id = ${realmId} AND (w.id IS NULL OR w.archived_at IS NULL)`;

/** Whether thread `t` can still ask for something: its quest is open and the owner can open the thread. */
export const canStillAskOf = (sql: SqlClient.SqlClient, thread = "t") =>
  sql`${isQuestStandingOf(sql, ["open"])} AND ${isErrandShownOf(sql, thread)}`;

/**
 * Whether thread `t` can raise an Inbox item in the Realm: an open quest of the owner (Rituals and their runs
 * included), or the Channel of an Outpost or of the Borderlands. Companions' quests and the host's global Chronicler
 * raise none.
 */
export const isInInboxOf = (sql: SqlClient.SqlClient, realmId: RealmId) =>
  sql`${isInRealmViewOf(sql, realmId)}
    AND ${canStillAskOf(sql)}
    AND (${isQuestKindOf(sql, "owner")} OR (${isQuestKindOf(sql, "chronicler")} AND m.chronicler_channel IS NOT NULL))`;

/**
 * Whether quest `m`, with its top thread `top`, is one whose requests the Channel of the Outpost gathers, or of the
 * Borderlands when `outpostId` is null: the owner's quests only, and not one being deleted.
 */
export const isInChannelOf = (sql: SqlClient.SqlClient, realmId: RealmId, outpostId: WorkspaceId | null) =>
  sql`${isInRealmViewOf(sql, realmId)}
    AND ${isQuestKindOf(sql, "owner")}
    AND ${isNotBeingDeletedOf(sql, "top")}
    AND ${outpostId === null ? sql`top.workspace_id IS NULL` : sql`top.workspace_id = ${outpostId}`}`;
