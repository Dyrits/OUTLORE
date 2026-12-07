import { defaultRealmId, type GuildmasterPlace, MissionId, type RealmId, ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, readSettings, type SettingWriter } from "../core/index.ts";
import { harnessFacts } from "../harness/index.ts";
import { channelKeyOf } from "./channels.ts";
import { changed, unchanged } from "./followUps.ts";
import { insertQuest } from "./missions.ts";
import { requireActiveOutpost } from "./outpostAccess.ts";
import { findOutpostMatches } from "./outpostResolution.ts";
import {
  isChroniclerChannelThread,
  isChroniclerQuest,
  isChroniclerThread,
  makeQuestChronicler,
  readChroniclerPlace,
} from "./questVisibility.ts";
import { readRealm } from "./realms.ts";

// Each Chronicler chat uses a hidden quest for turns, messages, usage and cards. The original chat keeps its existing
// thread ID and history, and each channel has its own place.
// This file is the place itself, a leaf the other Chronicler files and the quest endings build on.

/** Chronicler's title, in its thread tree and its usage; data made as Guildmaster is renamed by migrations 0041 and 0050. */
export const guildmasterTitle = "Chronicler";

/** Chronicler's quest and thread, made on first use. Callers run it in a transaction. */
export const ensureGuildmaster = Effect.fnUntraced(function* (
  channelId?: string | null,
  realmId?: RealmId | null,
  options?: { readonly allowArchivedRealm?: boolean },
) {
  const outpostId = channelId ?? null;
  const channel = channelKeyOf(channelId, realmId);
  const sql = yield* SqlClient.SqlClient;
  const existing = yield* readChroniclerPlace(channel);
  if (existing !== null) return { ...existing, isCreated: false } as const;
  if (outpostId !== null) yield* requireActiveOutpost(outpostId);
  const settings = yield* readSettings;
  const allowArchivedRealm = options?.allowArchivedRealm === true;
  const targetRealmId = channelId === null ? (realmId ?? defaultRealmId) : null;
  const started = yield* insertQuest(
    {
      allowArchivedRealm,
      firstMessage: null,
      isChannel: channel !== null,
      isTitleByOwner: true,
      outpost: null,
      outpostId,
      realmId: targetRealmId,
      shouldRememberChoices: false,
      // Chronicler runs on its own cheap Companion, never on a Realm's default.
      shouldUseRealmCompanion: false,
      title: guildmasterTitle,
    },
    {
      effort: "default",
      harness: settings.defaultHarness,
      model: harnessFacts[settings.defaultHarness].cheapestModel,
    },
    null,
  );
  // The default quest budget is for quests; Chronicler's own is the owner's to set (budget-control).
  yield* makeQuestChronicler(started.missionId, channel);
  if (allowArchivedRealm && targetRealmId !== null) {
    const targetRealm = yield* readRealm(targetRealmId);
    if (targetRealm?.archivedAt != null) {
      yield* sql`UPDATE missions SET ending = 'Archived' WHERE id = ${started.missionId}`;
    }
  }
  yield* sql`UPDATE missions SET budget_cost = NULL, budget_tokens = NULL WHERE id = ${started.missionId}`;
  return { isCreated: true, missionId: started.missionId, threadId: started.threadId } as const;
});

/** Where Chronicler's conversation is, made when it is not there yet. */
export const readGuildmaster = (channelId?: string | null, realmId?: RealmId | null) =>
  ensureGuildmaster(channelId, realmId).pipe(
    // Only making the place announces a change: a read that always did made every screen that follows changes reload
    // it at once, a loop that froze the Guild Hall.
    Effect.map(({ isCreated, missionId, threadId }) => {
      const place: GuildmasterPlace = { missionId: MissionId.make(missionId), threadId: ThreadId.make(threadId) };
      return isCreated ? changed(place) : unchanged(place);
    }),
  );

/** Whether the thread belongs to Chronicler. */
export const isGuildmasterThread = isChroniclerThread;

/** Whether the thread is an outpost or Borderlands channel conversation rather than the global Chronicler thread. */
export const isChannelThread = isChroniclerChannelThread;

/** Who a structural tool's caller writes settings as: Chronicler in its own conversation, otherwise a Ritual's run. */
export const settingWriterOfCaller = Effect.fnUntraced(function* (threadId: string) {
  return (yield* isGuildmasterThread(threadId))
    ? ("Chronicler" satisfies SettingWriter)
    : ("Ritual" satisfies SettingWriter);
});

/** Whether the quest is Chronicler's. */
export const isGuildmasterQuest = isChroniclerQuest;

/** Refuses to end, delete, or rename Chronicler's quest: it is permanent (quest coordination, Place). */
export const refuseGuildmaster = Effect.fnUntraced(function* (missionId: string, action: string) {
  if (yield* isGuildmasterQuest(missionId)) return yield* invalid(`Chronicler is permanent: it cannot be ${action}.`);
});

/** An outpost the owner or Chronicler named, by its folder or its name; null when none matches. */
export const findOutpost = Effect.fnUntraced(function* (given: string) {
  const matches = yield* findOutpostMatches(given, true);
  if (matches.length > 1)
    return yield* invalid("Several active outposts have that name. Use the outpost's folder or id.");
  const [outpost] = matches;
  return outpost?.path == null ? null : { name: outpost.name, path: outpost.path };
});

/**
 * The outpost a tool call names, for one that may leave it out: `isNamed` tells an outpost named but not found (`outpost`
 * null) from none named.
 */
export const readOptionalOutpost = Effect.fnUntraced(function* (given: string | undefined) {
  const wanted = given?.trim() ?? "";
  if (wanted === "") return { isNamed: false, outpost: null } as const;
  return { isNamed: true, outpost: yield* findOutpost(wanted) } as const;
});
