import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type MissionDetail } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { withClaude } from "../fixtures/claude.ts";
import { call, open, read, settle, startMission } from "../fixtures/service.ts";

// An errand that reported while its background command still ran: the turn its process wakes it for, once the command
// ends, is the last thing to settle the quest, and it reports nothing a second time.

const questAnswersIn = (detail: MissionDetail) => detail.messages.filter((message) => message.questAnswer != null);

describe("posting a quest's answer after an errand's background work", () => {
  it.live("posts it when the wake of an errand that reported earlier ends", () => {
    const { layer } = withClaude();
    return Effect.gen(function* () {
      const started = yield* startMission({ text: "slow 1000" });
      yield* settle(started.missionId, (detail) => detail.thread.state === "Underway");
      const errand = yield* open(started.threadId, "background 2000");
      // The stand-in cannot call a tool: the report an errand makes before its command ends is written as it records it.
      const sql = yield* SqlClient.SqlClient;
      yield* settle(started.missionId, (detail) => detail.messages.some((message) => message.sender === "agent"));
      yield* sql`UPDATE threads SET reported_turn_id = 'an-earlier-turn' WHERE id = ${errand.threadId}`;
      const channel = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      expect(questAnswersIn(yield* read(channel.missionId))).toEqual([]);

      yield* settle(started.missionId, (detail) =>
        detail.threads.some((thread) => thread.id === errand.threadId && thread.state === "Resting"),
      );
      yield* Effect.sleep("500 millis");
      expect(questAnswersIn(yield* read(channel.missionId))).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });
});
