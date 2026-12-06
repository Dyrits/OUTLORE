import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type MissionState } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { readGuildmaster } from "../../src/work/guildmasterPlace.ts";
import { makeOutpost, makeQuest, makeRealm } from "../fixtures/realms.ts";
import { call, withService } from "../fixtures/service.ts";

// Task 20: ReadStatusRows returns quests and errands of one Realm with their shown status, Outpost, and latest news.

const everyStatus: ReadonlyArray<MissionState> = [
  "Failed",
  "Attention",
  "Underway",
  "Waiting",
  "Resting",
  "Fresh",
  "Stopped",
  "Fulfilled",
  "Archived",
];

describe("Realm status rows (ReadStatusRows)", () => {
  it.live("returns quests and errands by shown status, includes Archived only on demand, and isolates Realms", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const base = Date.now() - 10_000;
        const otherRealm = yield* makeRealm("Other");
        const outpostA = yield* makeOutpost(defaultRealmId, "foundry");
        const outpostB = yield* makeOutpost(otherRealm.id, "other-yard");

        // Fresh quest (no messages)
        const freshQuest = yield* makeQuest(defaultRealmId, outpostA);
        yield* sql`UPDATE missions SET title = 'Fresh quest', last_activity_at = ${base + 100} WHERE id = ${freshQuest.missionId}`;

        // Resting quest with an Attention errand -> quest rolls up to Attention, errand is Attention
        const parentQuest = yield* makeQuest(defaultRealmId, outpostA);
        yield* sql`UPDATE missions SET title = 'Parent quest', last_activity_at = ${base + 200} WHERE id = ${parentQuest.missionId}`;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('m-parent', ${parentQuest.missionId}, ${parentQuest.threadId}, 'agent', 'Parent reply text', 1, ${base + 200}, 0)`;
        yield* sql`INSERT INTO threads (id, mission_id, parent_id, state, title, workspace_id)
          VALUES ('err-attn', ${parentQuest.missionId}, ${parentQuest.threadId}, 'Attention', 'Check build', ${outpostA})`;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('m-err', ${parentQuest.missionId}, 'err-attn', 'agent', 'Errand reply text', 1, ${base + 250}, 0)`;
        // Archived errand under the same quest
        yield* sql`INSERT INTO threads (id, mission_id, parent_id, state, title, workspace_id, archived_at)
          VALUES ('err-arch', ${parentQuest.missionId}, ${parentQuest.threadId}, 'Resting', 'Old errand', ${outpostA}, ${base + 260})`;
        yield* sql`UPDATE missions SET last_activity_at = ${base + 200} WHERE id = ${parentQuest.missionId}`;

        // Failed, Underway, Fulfilled, Archived quests
        const failedQuest = yield* makeQuest(defaultRealmId, outpostA);
        yield* sql`UPDATE missions SET title = 'Failed quest', last_activity_at = ${base + 300} WHERE id = ${failedQuest.missionId}`;
        yield* sql`UPDATE threads SET state = 'Failed' WHERE id = ${failedQuest.threadId}`;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('m-fail', ${failedQuest.missionId}, ${failedQuest.threadId}, 'user', 'go', 1, ${base + 300}, 0)`;

        const underwayQuest = yield* makeQuest(defaultRealmId, null);
        yield* sql`UPDATE missions SET title = 'Underway quest', last_activity_at = ${base + 400} WHERE id = ${underwayQuest.missionId}`;
        yield* sql`UPDATE threads SET state = 'Underway' WHERE id = ${underwayQuest.threadId}`;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('m-uw', ${underwayQuest.missionId}, ${underwayQuest.threadId}, 'user', 'go', 1, ${base + 400}, 0)`;

        const fulfilledQuest = yield* makeQuest(defaultRealmId, outpostA);
        yield* sql`UPDATE missions SET title = 'Done quest', ending = 'Fulfilled', last_activity_at = ${base + 500} WHERE id = ${fulfilledQuest.missionId}`;

        const archivedQuest = yield* makeQuest(defaultRealmId, outpostA);
        yield* sql`UPDATE missions SET title = 'Archived quest', ending = 'Archived', last_activity_at = ${base + 600} WHERE id = ${archivedQuest.missionId}`;

        // Excluded: Ritual, Companion quest, channel, other Realm quest
        yield* call({
          _tag: "CreateRitual",
          fallbacks: [],
          instruction: "Ping",
          primary: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
          requestId: crypto.randomUUID(),
          schedule: { _tag: "Daily", time: "09:00" },
          title: "Daily ping",
          workspacePath: null,
        });
        const companionQuest = yield* makeQuest(defaultRealmId, outpostA);
        yield* sql`UPDATE missions SET is_companion = 1 WHERE id = ${companionQuest.missionId}`;
        yield* readGuildmaster(outpostA);
        const otherQuest = yield* makeQuest(otherRealm.id, outpostB);
        yield* sql`UPDATE missions SET title = 'Other Realm quest', last_activity_at = 700 WHERE id = ${otherQuest.missionId}`;

        // Without Archived: neither Archived quest nor archived errand appears.
        const activeRows = yield* call({
          _tag: "ReadStatusRows",
          realmId: defaultRealmId,
          statuses: everyStatus.filter((status) => status !== "Archived"),
        });
        expect(activeRows.map((row) => ({ isErrand: row.isErrand, status: row.status, title: row.title }))).toEqual([
          { isErrand: false, status: "Fulfilled", title: "Done quest" },
          { isErrand: false, status: "Underway", title: "Underway quest" },
          { isErrand: false, status: "Failed", title: "Failed quest" },
          { isErrand: true, status: "Attention", title: "Check build" },
          { isErrand: false, status: "Attention", title: "Parent quest" },
          { isErrand: false, status: "Fresh", title: "Fresh quest" },
        ]);
        const errandRow = activeRows.find((row) => row.isErrand);
        expect(errandRow?.questTitle).toBe("Parent quest");
        expect(errandRow?.outpostName).toBe("foundry");
        expect(errandRow?.news).toBe("Errand reply text");

        // With Archived only: returns the Archived quest and the archived errand.
        const archivedRows = yield* call({
          _tag: "ReadStatusRows",
          realmId: defaultRealmId,
          statuses: ["Archived"],
        });
        expect(archivedRows.map((row) => ({ isErrand: row.isErrand, status: row.status, title: row.title }))).toEqual([
          { isErrand: false, status: "Archived", title: "Archived quest" },
          { isErrand: true, status: "Archived", title: "Old errand" },
        ]);

        // Other Realm returns only its own quest.
        const otherRows = yield* call({
          _tag: "ReadStatusRows",
          realmId: otherRealm.id,
          statuses: everyStatus,
        });
        expect(otherRows.map((row) => row.title)).toEqual(["Other Realm quest"]);
      }),
    ),
  );
});
