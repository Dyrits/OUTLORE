import { Schema } from "effect";
import { MessageId, MissionId, ThreadId } from "./ids.ts";

// Channel-quest message metadata and running background-task summaries (ADR 0033, Batch 3).

/** The follow-up message a quest answer responds to (ADR 0033). */
export const QuestAnswerTarget = Schema.Struct({
  excerpt: Schema.String,
  messageId: MessageId,
});
export type QuestAnswerTarget = typeof QuestAnswerTarget.Type;

/** Metadata on a quest's answer posted into its Outpost or Borderlands channel (ADR 0033). */
export const QuestAnswer = Schema.Struct({
  /** The follow-up owner message this answer responds to, or null when answering the quest's opening request. */
  answers: Schema.NullOr(QuestAnswerTarget),
  missionId: MissionId,
  title: Schema.String,
});
export type QuestAnswer = typeof QuestAnswer.Type;

/** Metadata on a channel message forwarded verbatim to a quest (ADR 0033, Batch 3b). */
export const ForwardedTo = Schema.Struct({
  missionId: MissionId,
  title: Schema.String,
});
export type ForwardedTo = typeof ForwardedTo.Type;

/** Metadata on a quest message forwarded verbatim from its Outpost or Borderlands channel (ADR 0033, Batch 3b). */
export const ForwardedFrom = Schema.Struct({
  outpostName: Schema.String,
});
export type ForwardedFrom = typeof ForwardedFrom.Type;

/** One running background command reported by a thread's harness (Task 41). */
export const BackgroundTaskView = Schema.Struct({
  command: Schema.NullOr(Schema.String),
  description: Schema.String,
  id: Schema.String,
  output: Schema.NullOr(Schema.String),
  startedAt: Schema.Number,
  threadId: ThreadId,
});
export type BackgroundTaskView = typeof BackgroundTaskView.Type;
