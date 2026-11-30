import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { withClaude, withoutNote } from "../fixtures/claude.ts";
import { call, settle, startMission } from "../fixtures/service.ts";
import { idleWith } from "../fixtures/standIns.ts";

describe("retrying a turn that no message of the owner started", () => {
  it.live("runs the thread again on the chosen Companion, with a note that the last turn failed", () => {
    const { layer } = withClaude();
    return Effect.gen(function* () {
      // The first turn answers; the background command then ends, and the wake it starts hits the plan limit.
      process.env.STAND_IN_WAKE_ERROR = "You've hit your 5-hour limit";
      const started = yield* startMission({ effort: "low", model: "haiku", text: "background 100" });
      const failed = yield* settle(started.missionId, (current) => current.thread.state === "Failed");
      expect(failed.thread).toMatchObject({ failure: "You've hit your 5-hour limit", waitingCount: 0 });
      delete process.env.STAND_IN_WAKE_ERROR;
      yield* call({
        _tag: "ChangeThreadRunner",
        accountId: null,
        effort: "low",
        harness: "claude",
        model: "opus",
        threadId: started.threadId,
      });
      yield* call({ _tag: "RetryThread", threadId: started.threadId });
      const detail = yield* settle(started.missionId, idleWith(2));
      expect(detail.thread).toMatchObject({ failure: null, model: "opus", state: "Resting" });
      const note = detail.messages.find((message) => message.sender === "user" && message.text.startsWith("Retry:"));
      expect(note?.text).toContain("You've hit your 5-hour limit");
      // The note is the service's, never the owner's own words (SA-06).
      const sql = yield* SqlClient.SqlClient;
      const marked = yield* sql`SELECT message_id FROM suggested_messages WHERE message_id = ${note?.id ?? ""}`;
      expect(marked).toHaveLength(1);
      expect(withoutNote(detail.messages.at(-1)?.text)).toContain(note?.text ?? "never");
    }).pipe(Effect.provide(layer));
  });
});
