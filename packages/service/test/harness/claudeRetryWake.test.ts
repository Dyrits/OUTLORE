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
      // The failure's own text never reaches the turn's input; the note is the same line whatever failed.
      expect(note?.text).toBe(
        "Retry: the last turn failed before it finished. Carry on from where the conversation stands.",
      );
      // The note is the service's, never the owner's own words (SA-06).
      const sql = yield* SqlClient.SqlClient;
      const marked = yield* sql`SELECT message_id FROM suggested_messages WHERE message_id = ${note?.id ?? ""}`;
      expect(marked).toHaveLength(1);
      expect(withoutNote(detail.messages.at(-1)?.text)).toContain(note?.text ?? "never");
    }).pipe(Effect.provide(layer));
  });

  it.live("reopens an ended quest the explicit way, with a journal entry, when the note is written", () => {
    const { layer } = withClaude();
    return Effect.gen(function* () {
      process.env.STAND_IN_WAKE_ERROR = "You've hit your 5-hour limit";
      const started = yield* startMission({ effort: "low", model: "haiku", text: "background 100" });
      yield* settle(started.missionId, (current) => current.thread.state === "Failed");
      delete process.env.STAND_IN_WAKE_ERROR;
      // A Failed thread is not stopped when its quest ends.
      const preview = yield* call({ _tag: "PreviewEnding", ending: "Archived", missionId: started.missionId });
      yield* call({ _tag: "EndMission", ending: "Archived", missionId: started.missionId, snapshot: preview.snapshot });
      yield* call({ _tag: "RetryThread", threadId: started.threadId });
      const detail = yield* settle(started.missionId, idleWith(2));
      expect(detail.thread).toMatchObject({ failure: null, state: "Resting" });
      expect(detail.mission.state).not.toBe("Archived");
      const journal = yield* call({ _tag: "ReadJournal", missionId: started.missionId });
      expect(journal.entries.map((entry) => entry.text).toReversed()).toEqual([
        "Archived by the user",
        "Reopened by the user",
      ]);
    }).pipe(Effect.provide(layer));
  });
});
