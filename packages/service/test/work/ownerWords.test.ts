import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { fakeHarnessLayer } from "../../src/index.ts";
import { say } from "../fixtures/guildmaster.ts";
import { call, settle, startMission, withService } from "../fixtures/service.ts";

describe("a quest the Borderlands channel opens by itself", () => {
  it.live("hangs from the owner message its turn read, not from one that arrived since", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const channel = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
        const request = `call suggest_mission ${JSON.stringify({ text: "Do it", title: "The request" })}`;
        yield* say(channel.threadId, request);
        // While that turn runs, a quest the owner starts copies its opening here, and a message waits its turn.
        yield* startMission({ realmId: defaultRealmId, text: "Started by hand" });
        yield* say(channel.threadId, "Still waiting");

        yield* settle(
          channel.missionId,
          (detail) => detail.thread.state === "Resting" && detail.messages.some((m) => m.text.startsWith("Echo:")),
          channel.threadId,
        );
        const [opened] = yield* sql<{ anchor: string | null }>`
          SELECT a.text AS anchor FROM missions m JOIN threads top ON top.id = m.top_thread_id
            LEFT JOIN messages a ON a.id = top.anchor_message_id WHERE m.title = 'The request'`;
        expect(opened?.anchor).toBe(request);
      }),
      fakeHarnessLayer("300 millis"),
    ),
  );
});
