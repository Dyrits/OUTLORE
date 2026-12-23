import type { MissionDetail, MissionId, ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { call, settle, startNamed } from "./service.ts";

/** Whether the thread is idle. */
export const isIdle = (detail: MissionDetail) => detail.thread.state === "Resting";
/** The text of the last message an agent wrote. */
export const lastAgentText = (detail: MissionDetail) =>
  detail.messages.filter((message) => message.sender === "agent").at(-1)?.text ?? "";

/** Starts a mission and waits for its first turn to end. */
export const startIdle = (text: string, workspacePath: string | null = null) =>
  Effect.gen(function* () {
    const started = yield* startNamed(text, workspacePath);
    yield* settle(started.missionId, isIdle);
    return started;
  });

/** The missions on the dashboard, not archived. */
export const listed = call({ _tag: "ListMissions", isArchived: false, search: null, state: null, workspaceId: null });

/** The Guildmaster's place, made on first use. */
export const guildmaster = call({ _tag: "ReadGuildmaster", channelId: null });

/**
 * Takes a channel's conversation out of its channel, which leaves it as an earlier version stored the conversation that
 * belonged to none: nothing makes one now.
 */
export const closeConversation = (missionId: MissionId) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`UPDATE missions SET chronicler_channel = NULL WHERE id = ${missionId}`;
  });

/** An empty conversation that belongs to no channel. */
export const closedConversation = Effect.gen(function* () {
  const place = yield* call({ _tag: "ReadGuildmaster", channelId: null });
  yield* closeConversation(place.missionId);
  return place;
});

/** Writes to the Guildmaster as the owner; the fake harness runs the scripted `call` line as its agent would. */
export const say = (threadId: ThreadId, text: string, outpostPath: string | null = null) =>
  call({ _tag: "SendMessage", delivery: null, outpostPath, requestId: crypto.randomUUID(), text, threadId });

/** Drives the owner's actual one-click approval for successful management fixtures. */
export const approvedCall = (place: { missionId: MissionId; threadId: ThreadId }, name: string, args: object) =>
  Effect.gen(function* () {
    yield* say(place.threadId, `call ${name} ${JSON.stringify(args)}`);
    const detail = yield* settle(
      place.missionId,
      (detail) => isIdle(detail) || detail.questions.some((question) => question.outcome === null),
      place.threadId,
    );
    const question = detail.questions.find((question) => question.outcome === null);
    if (question !== undefined)
      yield* call({ _tag: "AnswerQuestion", answer: "Allow", message: null, questionId: question.id });
    return lastAgentText(yield* settle(place.missionId, isIdle, place.threadId));
  });
