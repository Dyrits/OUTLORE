import { Settings } from "@outlore/contracts";
import { Effect, Exit, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { isSettingName, mayWriteSetting, readSettings, type SettingWriter, settingAuthority } from "../core/index.ts";
import {
  everyStanding,
  isNotBeingDeletedOf,
  isQuestKindOf,
  isVisibleQuestOf,
  readChannelRealm,
  readQuestPlacement,
  readThreadRealm,
} from "../quests/index.ts";
import { isBorderlandsChannel } from "./channels.ts";
import { readWorkingIds } from "./ending.ts";
import { readOptionalOutpost } from "./guildmasterPlace.ts";
import { parseJson } from "./guildmasterText.ts";
import { resolvePlacementRealm } from "./questPlacement.ts";
import type { ArgumentsOf } from "./threadTools.ts";
import { ritualTitleOf, titleOf } from "./titles.ts";
import { findFolderOutpost } from "./workspaces.ts";

// What structural tools check before acting. Settings and Ritual creation share their checks with the authorization
// derivation; quest derivation retains its own sequence because its failure order differs.

const refusal = (text: string) => ({ _tag: "Refused", text }) as const;

/** `change_setting` as the writer (Chronicler, or a Ritual's run): the setting, the value as JSON, and the settings before and after, whole. */
export const readSettingChange = Effect.fnUntraced(function* (
  writer: SettingWriter,
  args: ArgumentsOf<"change_setting">,
) {
  const setting = args.setting;
  if (!isSettingName(setting))
    return refusal(`Not done: no setting "${setting}". Read the settings first; use a name from them.`);
  if (!mayWriteSetting(writer, setting))
    return refusal(
      settingAuthority[setting] === "HostOwner"
        ? `Not done: ${setting} is the owner's alone to change, on the host itself, in the Workshop. Tell them where.`
        : `Not done: ${setting} is the owner's alone to change, in the Workshop. Tell them where.`,
    );
  const parsed = parseJson(args.value);
  if (Exit.isFailure(parsed))
    return refusal(`Not done: value must be JSON text, such as true, 14, or "Steer"; ${args.value} is not.`);
  const value = parsed.value;
  const before = yield* readSettings;
  // The value must decode as the setting, whole: a wrong shape or range changes nothing.
  const after = Schema.decodeUnknownExit(Settings)({ ...before, [setting]: value });
  if (Exit.isFailure(after))
    return refusal(
      `Not done: ${JSON.stringify(value)} is not a value ${setting} accepts. Read the settings for its shape.`,
    );
  return { _tag: "Clear", after: after.value, before: before[setting], setting, value } as const;
});

/** `act_on_mission`: the quest as stored, and for Stop the threads at work, after the refusals every action shares. */
export const readQuestAction = Effect.fnUntraced(function* (callerId: string, args: ArgumentsOf<"act_on_mission">) {
  const sql = yield* SqlClient.SqlClient;
  const channelRealmId = yield* readChannelRealm(callerId);
  const [quest] = yield* sql<{ id: string; title: string; ending: string | null }>`
      SELECT m.id, m.title, m.ending FROM missions m JOIN threads top ON top.id = m.top_thread_id
      WHERE m.id = ${args.mission} AND ${isVisibleQuestOf(sql)}
        AND (${channelRealmId} IS NULL OR m.realm_id = ${channelRealmId})`;
  if (quest === undefined) return refusal("Not done: no such quest.");
  if (args.action === "Rename" && titleOf(args.title ?? "") === "") return refusal("Not done: give the new title.");
  const ids: ReadonlyArray<string> = args.action === "Stop" ? yield* readWorkingIds(args.mission) : [];
  if (args.action === "Stop" && ids.length === 0) return refusal(`"${quest.title}" has no thread at work to stop.`);
  return { _tag: "Clear", ids, quest } as const;
});

/** Resolves Ritual creation in the caller's outpost and binds its origin and destination to approval. */
export const readRitualPreflight = Effect.fnUntraced(function* (callerId: string, args: ArgumentsOf<"create_ritual">) {
  const sql = yield* SqlClient.SqlClient;
  if (args.instruction.trim() === "" || titleOf(args.title) === "") return refusal("Give an instruction and a title.");
  const [caller] = yield* sql<{
    missionId: string;
    isControl: number;
    channel: string | null;
    ritualId: string | null;
  }>`SELECT m.id AS missionId, ${isQuestKindOf(sql, "chronicler")} AS isControl, m.chronicler_channel AS channel,
      r.id AS ritualId FROM threads t JOIN missions m ON m.id = t.mission_id
      LEFT JOIN rituals r ON r.mission_id = m.id WHERE t.id = ${callerId} AND ${isNotBeingDeletedOf(sql)}`;
  if (caller === undefined || caller.ritualId !== null) return refusal("A Ritual run cannot create a Ritual.");
  const isLegacyConversation = caller.isControl === 1 && caller.channel === null;
  if (!isLegacyConversation && (args.outpost !== undefined || args.origin !== undefined))
    return refusal("Leave outpost and origin out. Outlore uses this conversation's outpost and quest.");
  if (args.outpost !== undefined && args.origin !== undefined) return refusal("Give outpost or origin, not both.");
  const originMissionId = caller.isControl === 0 ? caller.missionId : args.origin?.trim() || null;
  const [origin] =
    originMissionId === null
      ? []
      : yield* sql<{
          outpostId: string | null;
          name: string | null;
          path: string | null;
          archivedAt: number | null;
        }>`SELECT w.id AS outpostId, w.name, w.path, w.archived_at AS archivedAt
    FROM missions m JOIN threads t ON t.id = m.top_thread_id
    LEFT JOIN workspaces w ON w.id = t.workspace_id
    WHERE m.id = ${originMissionId} AND ${isVisibleQuestOf(sql, everyStanding, { top: "t" })}
      AND NOT EXISTS (SELECT 1 FROM rituals WHERE mission_id = m.id)`;
  if (originMissionId !== null && origin === undefined) return refusal("No such origin quest.");
  const [channelOutpost] =
    caller.channel === null || isBorderlandsChannel(caller.channel)
      ? []
      : yield* sql<{
          outpostId: string;
          name: string;
          path: string | null;
          archivedAt: number | null;
        }>`SELECT id AS outpostId, name, path, archived_at AS archivedAt FROM workspaces WHERE id = ${caller.channel}`;
  if (caller.channel !== null && !isBorderlandsChannel(caller.channel) && channelOutpost === undefined)
    return refusal("This conversation's outpost no longer exists.");
  const destination = origin ?? channelOutpost;
  if (destination !== undefined && destination.archivedAt !== null)
    return refusal("Restore this archived outpost before creating a Ritual.");
  const { isNamed, outpost: namedOutpost } = yield* readOptionalOutpost(args.outpost);
  if (isNamed && namedOutpost === null) return refusal(`Not created: no outpost "${args.outpost}".`);
  const outpost = destination?.name == null ? namedOutpost : { name: destination.name, path: destination.path };
  return {
    _tag: "Clear",
    originMissionId,
    outpost,
    outpostId: destination?.outpostId ?? null,
    title: ritualTitleOf(args.title),
  } as const;
});

/**
 * The Realm a Ritual about to be created goes in, whose Companions it takes: that of the Outpost it works in, whether
 * the conversation, its origin quest, or Chronicler's `outpost` names it; else the origin quest's, else the caller's.
 */
export const readRitualRealm = Effect.fnUntraced(function* (
  callerId: string,
  ritual: {
    readonly originMissionId: string | null;
    readonly outpost: { readonly path: string | null } | null;
    readonly outpostId: string | null;
  },
) {
  const path = ritual.outpost?.path ?? null;
  const outpostId = ritual.outpostId ?? (path === null ? null : yield* findFolderOutpost(path));
  if (outpostId !== null) return yield* resolvePlacementRealm(outpostId, null);
  const origin = ritual.originMissionId === null ? null : yield* readQuestPlacement(ritual.originMissionId);
  return yield* resolvePlacementRealm(null, origin?.realmId ?? (yield* readThreadRealm(callerId)));
});
