import { describe, expect, it } from "@effect/vitest";
import { ReadGuildmaster } from "@outlore/contracts";
import { Effect, Exit, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import { mayMessage } from "../../src/work/reach.ts";
import { admitTurn } from "../../src/work/turnAdmission.ts";
import { closeConversation, isIdle, lastAgentText, say, startIdle } from "../fixtures/guildmaster.ts";
import { call, fixture, read, settle } from "../fixtures/service.ts";

// The conversation that belonged to no channel is closed (CHG-1061): its messages are kept, nothing writes to it, and
// nothing runs it.

const fixtures: ReturnType<typeof fixture>[] = [];
const setup = () => {
  const value = fixture();
  fixtures.push(value);
  return value;
};
afterEach(() => {
  for (const value of fixtures.splice(0)) value.remove();
});

/** A conversation an earlier version left with a message and its reply. */
const left = Effect.gen(function* () {
  const place = yield* call({ _tag: "ReadGuildmaster", channelId: null });
  yield* say(place.threadId, "Remember this");
  yield* settle(
    place.missionId,
    (detail) => detail.thread.state === "Resting" && detail.messages.length === 2,
    place.threadId,
  );
  yield* closeConversation(place.missionId);
  return place;
});

describe("the closed conversation", () => {
  it.live("keeps its messages and takes no new one from the owner, as a message or as a Reply", () =>
    Effect.gen(function* () {
      const place = yield* left;
      const refused = yield* Effect.flip(say(place.threadId, "Still there?"));
      expect(JSON.stringify(refused)).toContain("This conversation is closed");
      const [first] = (yield* read(place.missionId)).messages;
      if (first === undefined) return yield* Effect.die("Missing message");
      const reply = yield* Effect.flip(
        call({
          _tag: "ReplyToMessage",
          effort: "default",
          messageId: first.id,
          model: "default",
          requestId: crypto.randomUUID(),
        }),
      );
      expect(JSON.stringify(reply)).toContain("This conversation is closed");
      expect((yield* read(place.missionId)).messages.map((message) => message.text)).toEqual([
        "Remember this",
        "Echo: Remember this",
      ]);
    }).pipe(Effect.provide(setup().layer)),
  );

  it.live("refuses a Reply on a message that had one before it closed", () =>
    Effect.gen(function* () {
      const place = yield* call({ _tag: "ReadGuildmaster", channelId: null });
      yield* say(place.threadId, "Remember this");
      const [first] = (yield* settle(place.missionId, (detail) => detail.messages.length === 2, place.threadId))
        .messages;
      if (first === undefined) return yield* Effect.die("Missing message");
      const reply = () =>
        call({
          _tag: "ReplyToMessage",
          effort: "default",
          messageId: first.id,
          model: "default",
          requestId: crypto.randomUUID(),
        });
      expect((yield* reply()).isNew).toBe(true);
      yield* closeConversation(place.missionId);
      expect(JSON.stringify(yield* Effect.flip(reply()))).toContain("This conversation is closed");
    }).pipe(Effect.provide(setup().layer)),
  );

  it.live("is not one a thread may write to or is told of, while a channel still is", () =>
    Effect.gen(function* () {
      const place = yield* left;
      const channel = yield* call({ _tag: "ReadGuildmaster", channelId: null });
      const quest = yield* startIdle("Some work");
      expect(yield* mayMessage(quest.threadId, place.threadId)).toBe(false);
      expect(yield* mayMessage(quest.threadId, channel.threadId)).toBe(true);
      yield* say(quest.threadId, "context");
      const context = lastAgentText(yield* settle(quest.missionId, isIdle, quest.threadId));
      expect(context).toContain("# Threads in Outlore");
      expect(context).not.toContain(place.threadId);
    }).pipe(Effect.provide(setup().layer)),
  );

  it.live("runs no turn for a message that was still waiting when it closed", () =>
    Effect.gen(function* () {
      const place = yield* left;
      const sql = yield* SqlClient.SqlClient;
      yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
        VALUES ('left-waiting', ${place.missionId}, ${place.threadId}, 'user', 'Left waiting', 99, 9000, 0)`;
      expect(yield* admitTurn(place.threadId)).toBeNull();
    }).pipe(Effect.provide(setup().layer)),
  );

  it.live("gets no line when the budget for every quest changes", () =>
    Effect.gen(function* () {
      const place = yield* left;
      const settings = yield* call({ _tag: "ReadSettings" });
      yield* call({ _tag: "UpdateSettings", settings: { ...settings, globalBudget: { cost: null, tokens: 100 } } });
      expect((yield* read(place.missionId)).budgetEvents).toEqual([]);
    }).pipe(Effect.provide(setup().layer)),
  );

  it("is not asked for any more: a request for a conversation names a channel", () => {
    const decode = Schema.decodeUnknownExit(ReadGuildmaster);
    expect(Exit.isFailure(decode({ _tag: "ReadGuildmaster" }))).toBe(true);
    expect(Exit.isSuccess(decode({ _tag: "ReadGuildmaster", channelId: null }))).toBe(true);
  });
});
