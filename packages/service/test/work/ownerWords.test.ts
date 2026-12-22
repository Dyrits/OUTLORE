import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type MessageId, type MissionId, type ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { fakeHarnessLayer } from "../../src/index.ts";
import { say } from "../fixtures/guildmaster.ts";
import { call, settle, startMission, withService } from "../fixtures/service.ts";
import { answer, openQuestions } from "./guildmasterHelpers.ts";

const borderlands = call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });

/** What the named quest hangs from, or null for none. */
const anchorOf = (title: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [opened] = yield* sql<{ anchor: string | null }>`
      SELECT a.text AS anchor FROM missions m JOIN threads top ON top.id = m.top_thread_id
        LEFT JOIN messages a ON a.id = top.anchor_message_id WHERE m.title = ${title}`;
    if (opened === undefined) return yield* Effect.die(`No quest is titled ${title}`);
    return opened.anchor;
  });

/** Waits until the channel's turn holds at a question, so that what arrives next arrives during that turn. */
const heldTurn = (channel: { missionId: MissionId; threadId: ThreadId }) =>
  Effect.gen(function* () {
    const held = yield* settle(channel.missionId, (detail) => openQuestions(detail).length > 0, channel.threadId);
    const [question] = openQuestions(held);
    if (question === undefined) return yield* Effect.die("The turn asked nothing");
    return call({ _tag: "AnswerQuestion", answer: "Allow", message: null, questionId: question.id });
  });

const hold = `ask ${JSON.stringify({ action: "Go on", command: "go on" })}`;

/** The channel is asked about a request that names a quest already there, so its turn holds a card. */
const askByCard = Effect.gen(function* () {
  const existing = yield* startMission({ realmId: defaultRealmId, text: "Already there" });
  const channel = yield* borderlands;
  const request = `call suggest_mission ${JSON.stringify({ missions: [existing.missionId], text: "Do it", title: "The request" })}`;
  yield* say(channel.threadId, request);
  const waiting = yield* settle(
    channel.missionId,
    (detail) => detail.suggestions.some((suggestion) => suggestion.outcome === null),
    channel.threadId,
  );
  const card = waiting.suggestions.find((suggestion) => suggestion.outcome === null);
  if (card === undefined) return yield* Effect.die("Missing card");
  const message = waiting.messages.find((each) => each.text === request);
  if (message === undefined) return yield* Effect.die("Missing request");
  return { card, channel, message, request };
});

describe("a quest the Borderlands channel opens by itself", () => {
  it.live("hangs from the owner message its turn read, not from one that arrived since", () =>
    withService(
      Effect.gen(function* () {
        const channel = yield* borderlands;
        const request = `${hold}\ncall suggest_mission ${JSON.stringify({ text: "Do it", title: "The request" })}`;
        yield* say(channel.threadId, request);
        const release = yield* heldTurn(channel);
        // While that turn holds, a quest the owner starts copies its opening here, and a message waits its turn.
        yield* startMission({ realmId: defaultRealmId, text: "Started by hand" });
        yield* say(channel.threadId, "Still waiting");
        const waiting = yield* settle(channel.missionId, () => true, channel.threadId);
        expect(waiting.messages.find((m) => m.text === "Still waiting")).toMatchObject({ isDelivered: false });
        yield* release;

        yield* settle(
          channel.missionId,
          (detail) => detail.thread.state === "Resting" && detail.messages.some((m) => m.text.startsWith("Echo:")),
          channel.threadId,
        );
        expect(yield* anchorOf("The request")).toBe(request);
      }),
      fakeHarnessLayer("10 millis"),
    ),
  );
});

describe("a quest the owner opens from the Borderlands channel's card", () => {
  it.live("hangs from the owner message the asking turn read, not from one written since", () =>
    withService(
      Effect.gen(function* () {
        const { card, channel, request } = yield* askByCard;
        yield* say(channel.threadId, "Written since");
        yield* answer(card, { _tag: "NewMission", effort: "default", model: "default" });

        expect(yield* anchorOf("The request")).toBe(request);
      }),
      fakeHarnessLayer("10 millis"),
    ),
  );

  it.live("is not moved by a message steered into the turn while the card waits", () =>
    withService(
      Effect.gen(function* () {
        const { card, channel, request } = yield* askByCard;
        yield* call({
          _tag: "SendMessage",
          delivery: "Steer",
          requestId: crypto.randomUUID(),
          text: "Steered in since",
          threadId: channel.threadId,
        });
        yield* settle(
          channel.missionId,
          (detail) => detail.messages.some((m) => m.text === "Steered in since" && m.isDelivered),
          channel.threadId,
        );
        yield* answer(card, { _tag: "NewMission", effort: "default", model: "default" });

        expect(yield* anchorOf("The request")).toBe(request);
      }),
      fakeHarnessLayer("10 millis"),
    ),
  );

  it.live("opens with no anchor when the owner's Reply already hung a quest from that message", () =>
    withService(
      Effect.gen(function* () {
        const { card, message } = yield* askByCard;
        yield* call({
          _tag: "ReplyToMessage",
          effort: "default",
          messageId: message.id as MessageId,
          model: "default",
          requestId: crypto.randomUUID(),
          text: "Look at this first",
        });
        yield* answer(card, { _tag: "NewMission", effort: "default", model: "default" });

        expect(yield* anchorOf("The request")).toBe(null);
      }),
      fakeHarnessLayer("10 millis"),
    ),
  );
});
