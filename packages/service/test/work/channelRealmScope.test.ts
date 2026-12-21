import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, mentionTokenOf, SuggestionId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { readChannelRealm } from "../../src/quests/index.ts";
import { readGuildmaster } from "../../src/work/guildmasterPlace.ts";
import { readQuestAction } from "../../src/work/guildmasterPreflight.ts";
import { findMissions } from "../../src/work/matching.ts";
import { readTurnReach } from "../../src/work/mentions.ts";
import { checkOutpostCreation, checkOutpostRename } from "../../src/work/outpostChecks.ts";
import { mayMessage, mayReadJournal } from "../../src/work/reach.ts";
import { prepareStartingContext } from "../../src/work/startingContext.ts";
import { carryOut } from "../../src/work/suggestionAnswers.ts";
import { Suggestions } from "../../src/work/suggestions.ts";
import { createOutpost, renameOutpost } from "../../src/work/workspaces.ts";
import { makeOutpost, makeQuest, makeRealm } from "../fixtures/realms.ts";
import { call, withService } from "../fixtures/service.ts";

// Task 18: an Outpost or Borderlands channel sees and acts on its own Realm only; global Chronicler keeps the host.

describe("channel Realm scoping", () => {
  it.live("limits a channel's context and tools to its own Realm while global Chronicler keeps the whole host", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const realmB = yield* makeRealm("Beta");
        const outpostA = yield* makeOutpost(defaultRealmId, "alpha-base");
        const outpostB = yield* makeOutpost(realmB.id, "beta-citadel");
        const questA = yield* makeQuest(defaultRealmId, outpostA);
        const questB = yield* makeQuest(realmB.id, outpostB);
        yield* sql`UPDATE missions SET title = 'Alpha lantern signal' WHERE id = ${questA.missionId}`;
        yield* sql`UPDATE missions SET title = 'Beta lantern signal' WHERE id = ${questB.missionId}`;
        const ritualA = yield* call({
          _tag: "CreateRitual",
          fallbacks: [],
          instruction: "Check alpha",
          primary: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
          requestId: crypto.randomUUID(),
          schedule: { _tag: "Daily", time: "09:00" },
          title: "Alpha dawn check",
          workspacePath: null,
        });
        const ritualB = yield* call({
          _tag: "CreateRitual",
          fallbacks: [],
          instruction: "Check beta",
          primary: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
          requestId: crypto.randomUUID(),
          schedule: { _tag: "Daily", time: "10:00" },
          title: "Beta dusk check",
          workspacePath: null,
        });
        yield* sql`UPDATE missions SET realm_id = ${realmB.id} WHERE id = ${ritualB.missionId}`;
        expect(ritualA.missionId).not.toBe(ritualB.missionId);

        const channelA = (yield* readGuildmaster(outpostA)).value;
        const borderlandsA = (yield* readGuildmaster(null, defaultRealmId)).value;
        const global = (yield* readGuildmaster()).value;

        // 1. Starting context: channel A sees only Realm A; global Chronicler sees both.
        const contextA = (yield* prepareStartingContext(channelA.threadId)).note;
        expect(contextA).toContain("alpha-base");
        expect(contextA).toContain("Alpha lantern signal");
        expect(contextA).toContain("Alpha dawn check");
        expect(contextA).not.toContain("beta-citadel");
        expect(contextA).not.toContain("Beta lantern signal");
        expect(contextA).not.toContain("Beta dusk check");

        const borderlandsContextA = (yield* prepareStartingContext(borderlandsA.threadId)).note;
        expect(borderlandsContextA).toContain("alpha-base");
        expect(borderlandsContextA).not.toContain("beta-citadel");
        expect(borderlandsContextA).not.toContain("Beta lantern signal");

        const globalContext = (yield* prepareStartingContext(global.threadId)).note;
        expect(globalContext).toContain("alpha-base");
        expect(globalContext).toContain("beta-citadel");
        expect(globalContext).toContain("Alpha lantern signal");
        expect(globalContext).toContain("Beta lantern signal");

        // 2. find_missions: channel A finds only Realm A's quest; global finds both.
        const matchesA = yield* findMissions(channelA.threadId, "lantern signal");
        expect(matchesA.map((match) => match.id)).toEqual([questA.missionId]);
        const matchesGlobal = yield* findMissions(global.threadId, "lantern signal");
        expect(matchesGlobal.map((match) => match.id).sort()).toEqual([questA.missionId, questB.missionId].sort());

        // 3. act_on_mission: channel A refuses Realm B's quest with the same message as a missing quest.
        const actionCrossRealm = yield* readQuestAction(channelA.threadId, {
          action: "Rename",
          mission: questB.missionId,
          title: "Stolen",
        });
        expect(actionCrossRealm).toEqual({ _tag: "Refused", text: "Not done: no such quest." });
        const actionGlobal = yield* readQuestAction(global.threadId, {
          action: "Rename",
          mission: questB.missionId,
          title: "Allowed",
        });
        expect(actionGlobal._tag).toBe("Clear");

        // 4. rename_outpost: channel A refuses Realm B's Outpost; global clears it.
        const channelRealmA = yield* readChannelRealm(channelA.threadId);
        expect(channelRealmA).toBe(defaultRealmId);
        const renameCrossRealm = yield* checkOutpostRename({ name: "moved", outpost: outpostB }, channelRealmA);
        expect(renameCrossRealm._tag).toBe("Refused");
        const renameGlobal = yield* checkOutpostRename({ name: "moved", outpost: outpostB }, null);
        expect(renameGlobal._tag).toBe("Clear");

        // 5. send_thread_message & read_journal: channel A reaches Realm A's quest only; global reaches both.
        expect(yield* mayMessage(channelA.threadId, questA.threadId)).toBe(true);
        expect(yield* mayMessage(channelA.threadId, questB.threadId)).toBe(false);
        expect(yield* mayMessage(global.threadId, questB.threadId)).toBe(true);

        expect(yield* mayReadJournal(channelA.threadId, questA.missionId)).toBe(true);
        expect(yield* mayReadJournal(channelA.threadId, questB.missionId)).toBe(false);
        expect(yield* mayReadJournal(global.threadId, questB.missionId)).toBe(true);

        // Even when an owner message in channel A's current turn mentions a quest in Realm B, journal reach stays denied.
        yield* sql`INSERT INTO turns (id, thread_id, status, started_at, harness, model, permission_mode)
          VALUES ('turn-mention-b', ${channelA.threadId}, 'running', 4000, 'claude', 'default', 'Supervised')`;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, delivered_turn_id, is_conversation_only)
          VALUES ('msg-mention-b', ${channelA.missionId}, ${channelA.threadId}, 'user', ${`Check ${mentionTokenOf({ id: questB.missionId, kind: "quest" })}`}, 1, 4000, 'turn-mention-b', 0)`;
        expect((yield* readTurnReach(channelA.threadId)).readable.has(questB.missionId)).toBe(true);
        expect(yield* mayReadJournal(channelA.threadId, questB.missionId)).toBe(false);

        // 6. create_outpost & rename_outpost name collision checks and validation stay within the caller's Realm.
        const createSameAsOtherRealm = yield* checkOutpostCreation({ name: "beta-citadel" }, channelRealmA);
        expect(createSameAsOtherRealm._tag).toBe("Clear");
        if (createSameAsOtherRealm._tag === "Clear") expect(createSameAsOtherRealm.hasDuplicateName).toBe(false);
        // The global Chronicler has no channel Realm: a name used only in Realm B is no collision for an Outpost made in
        // its own Realm (the default one), nor for renaming an Outpost of Realm A.
        const createGlobal = yield* checkOutpostCreation({ name: "beta-citadel" }, null);
        expect(createGlobal._tag).toBe("Clear");
        if (createGlobal._tag === "Clear") expect(createGlobal.hasDuplicateName).toBe(false);
        const renameGlobalOtherRealm = yield* checkOutpostRename({ name: "beta-citadel", outpost: outpostA }, null);
        expect(renameGlobalOtherRealm._tag).toBe("Clear");
        if (renameGlobalOtherRealm._tag === "Clear") expect(renameGlobalOtherRealm.hasDuplicateName).toBe(false);
        // Renaming without the duplicate-name allowance succeeds when only another Realm has the name.
        const outpostGamma = yield* makeOutpost(defaultRealmId, "gamma-hall");
        yield* makeOutpost(realmB.id, "beta-annex");
        yield* renameOutpost(outpostGamma, "beta-annex", false);
        const [renamedGamma] = yield* sql<{ name: string }>`SELECT name FROM workspaces WHERE id = ${outpostGamma}`;
        expect(renamedGamma?.name).toBe("beta-annex");

        yield* createOutpost(null, "beta-citadel", false, defaultRealmId);
        const renameSameAsOtherRealm = yield* checkOutpostRename(
          { name: "beta-citadel", outpost: outpostA },
          channelRealmA,
        );
        expect(renameSameAsOtherRealm._tag).toBe("Clear");
        if (renameSameAsOtherRealm._tag === "Clear") expect(renameSameAsOtherRealm.hasDuplicateName).toBe(true);
        yield* renameOutpost(outpostA, "beta-citadel", true);

        // 7. suggest_mission and NewMission suggestion answers from a non-default Realm's Borderlands stay in that Realm
        //    and ignore quest IDs from another Realm.
        const borderlandsB = (yield* readGuildmaster(null, realmB.id)).value;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-borderlands-b', ${borderlandsB.missionId}, ${borderlandsB.threadId}, 'user', 'Start beta task', 1, 5000, 0)`;
        yield* sql`INSERT INTO turns (id, thread_id, status, started_at) VALUES ('turn-b', ${borderlandsB.threadId}, 'running', 5000)`;
        yield* sql`UPDATE messages SET delivered_turn_id = 'turn-b' WHERE id = 'msg-borderlands-b'`;
        const suggestions = yield* Suggestions;
        const opened = (yield* suggestions.suggest(borderlandsB.threadId, {
          missions: [questA.missionId],
          text: "Start beta task",
          title: "Beta borderlands task",
        })).value;
        expect(opened._tag).toBe("OpenedWithoutAsking");
        if (opened._tag === "OpenedWithoutAsking") {
          const [placed] = yield* sql<{ realmId: string }>`
            SELECT realm_id AS realmId FROM missions WHERE id = ${opened.resolution.targetMissionId}`;
          expect(placed?.realmId).toBe(realmB.id);
        }

        // The quest above hangs from the first message, and a message holds one quest: the next answer needs its own.
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-borderlands-b2', ${borderlandsB.missionId}, ${borderlandsB.threadId}, 'user', 'Another beta task', 3, 5050, 0)`;

        const carried = yield* carryOut(
          {
            accountId: null,
            askedAt: 5100,
            backups: [],
            effort: "default",
            harness: "claude",
            id: SuggestionId.make("sug-borderlands-b"),
            isAutomatic: false,
            isFromGuildmaster: true,
            isRitual: false,
            matches: [],
            model: "default",
            outcome: null,
            outpostPath: null,
            resolvedAt: null,
            targetMissionId: null,
            targetThreadId: null,
            targetTitle: null,
            text: "Fallback beta task",
            threadId: borderlandsB.threadId,
            title: "Fallback beta task",
          },
          { _tag: "NewMission", effort: "default", model: "default" },
        );
        const [carriedMission] = yield* sql<{ realmId: string }>`
          SELECT realm_id AS realmId FROM missions WHERE id = ${carried.targetMissionId}`;
        expect(carriedMission?.realmId).toBe(realmB.id);
      }),
    ),
  );
});
