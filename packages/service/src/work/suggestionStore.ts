import type { RealmId, Suggestion, SuggestionMatch, TierName } from "@outlore/contracts";
import { Effect, Exit, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { readSettings } from "../core/index.ts";
import { companionOf, tierPresetOf } from "./guildmasterCompanions.ts";
import { readMissionSummaryMap } from "./matching.ts";
import { isQuestKindOf } from "./questVisibility.ts";
import { readSettingsInRealm } from "./realmCompanions.ts";

type SuggestionRow = Omit<Suggestion, "backups" | "isAutomatic" | "isFromGuildmaster" | "isRitual" | "matches"> & {
  isAutomatic: number;
  isFromGuildmaster: number;
  isRitual: number;
  realmId: RealmId;
  tier: string | null;
  matches: string;
};

const selectSuggestions = (sql: SqlClient.SqlClient) => sql`
  SELECT s.id, s.thread_id AS threadId, s.text, s.title, s.matches, s.asked_at AS askedAt, s.outcome,
    s.is_automatic AS isAutomatic, ${isQuestKindOf(sql, "chronicler")} AS isFromGuildmaster, s.is_ritual AS isRitual, s.tier AS tier, s.outpost_path AS outpostPath, s.target_mission_id AS targetMissionId, s.target_thread_id AS targetThreadId,
    s.target_title AS targetTitle, s.resolved_at AS resolvedAt, s.forward_message_id AS forwardMessageId, t.model, t.effort, t.harness,
    t.account_id AS accountId,
    COALESCE((SELECT w.realm_id FROM workspaces w WHERE s.outpost_path IS NOT NULL AND w.path = s.outpost_path LIMIT 1), m.realm_id) AS realmId
  FROM suggestions s JOIN threads t ON t.id = s.thread_id JOIN missions m ON m.id = t.mission_id`;

// Offered mission ids are stored as JSON text; a value that no longer decodes offers none.
const decodeMatchIds = Schema.decodeUnknownExit(Schema.fromJsonString(Schema.Array(Schema.String)));
const matchIdsOf = (text: string): ReadonlyArray<string> => {
  const decoded = decodeMatchIds(text);
  return Exit.isSuccess(decoded) ? decoded.value : [];
};

const tierOf = (stored: string | null): TierName | null =>
  stored === "Light" || stored === "Balanced" || stored === "Heavy" ? stored : null;

/** Suggestions with their offered missions as they stand now; a mission deleted since is no longer offered. */
const withMatches = Effect.fnUntraced(function* (rows: ReadonlyArray<SuggestionRow>) {
  const ids = [...new Set(rows.flatMap((row) => matchIdsOf(row.matches)))];
  const summaries = yield* readMissionSummaryMap(ids);
  const settings = yield* readSettings;
  const realmIds = [...new Set(rows.map((row) => row.realmId))];
  const settingsByRealm = new Map(
    yield* Effect.forEach(realmIds, (realmId) =>
      readSettingsInRealm(realmId).pipe(Effect.map((realmSettings) => [realmId, realmSettings] as const)),
    ),
  );
  return rows.map(({ isAutomatic, isFromGuildmaster, isRitual, matches, realmId, tier, ...row }) => {
    const rowSettings = settingsByRealm.get(realmId) ?? settings;
    const name = tierOf(tier);
    const preset = isFromGuildmaster === 1 ? tierPresetOf(rowSettings, name) : null;
    return {
      ...row,
      // Chronicler's own Companion only routes: a new quest it offers starts on the tier chosen, else the default.
      // The tier's account is named again because a Runner's account is a plain string and the contract's is branded.
      ...(isFromGuildmaster === 1
        ? { ...companionOf(rowSettings, name, {}), accountId: preset?.accountId ?? null }
        : {}),
      backups: preset?.backups ?? rowSettings.backups,
      isAutomatic: isAutomatic === 1,
      isFromGuildmaster: isFromGuildmaster === 1,
      isRitual: isRitual === 1,
      matches: matchIdsOf(matches).flatMap((id): Array<SuggestionMatch> => {
        const summary = summaries.get(id);
        return summary === undefined ? [] : [{ missionId: summary.id, state: summary.state, title: summary.title }];
      }),
    };
  });
});

/** A thread's suggestions, open and resolved, in the order made. */
export const listThreadSuggestions = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  return yield* withMatches(
    yield* sql<SuggestionRow>`${selectSuggestions(sql)} WHERE s.thread_id = ${threadId} ORDER BY s.asked_at, s.rowid`,
  );
});

/** One suggestion by its identifier, or null. */
export const readSuggestion = Effect.fnUntraced(function* (suggestionId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [suggestion] = yield* withMatches(
    yield* sql<SuggestionRow>`${selectSuggestions(sql)} WHERE s.id = ${suggestionId}`,
  );
  return suggestion ?? null;
});
