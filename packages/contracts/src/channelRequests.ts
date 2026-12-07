import { Schema } from "effect";
import { BudgetStop } from "./budgets.ts";
import { MissionId, RealmId, ThreadId, WorkspaceId } from "./ids.ts";
import { Question } from "./questions.ts";
import { Suggestion } from "./suggestions.ts";
import { ChatterNotice } from "./threadRecords.ts";

// Channel request records shown in an Outpost or Borderlands conversation (ADR 0033, Batch 3a).

const requestHeader = {
  at: Schema.Number,
  errandTitle: Schema.NullOr(Schema.String),
  missionId: MissionId,
  questTitle: Schema.String,
  threadId: ThreadId,
};

/** One request item arising in a quest, errand, Ritual run, or mentioned Companion of a channel. */
export const ChannelRequestItem = Schema.Union([
  Schema.TaggedStruct("Question", {
    ...requestHeader,
    question: Question,
  }),
  Schema.TaggedStruct("Suggestion", {
    ...requestHeader,
    suggestion: Suggestion,
  }),
  Schema.TaggedStruct("BudgetStop", {
    ...requestHeader,
    budgetStop: BudgetStop,
  }),
  Schema.TaggedStruct("ChatterHold", {
    ...requestHeader,
    chatter: ChatterNotice,
  }),
  Schema.TaggedStruct("Failure", {
    ...requestHeader,
    failure: Schema.NullOr(Schema.String),
  }),
]);
export type ChannelRequestItem = typeof ChannelRequestItem.Type;

/** All quest and errand requests shown in one Outpost or Borderlands channel. */
export const ChannelRequestsView = Schema.Struct({
  items: Schema.Array(ChannelRequestItem),
});
export type ChannelRequestsView = typeof ChannelRequestsView.Type;

/** Reads questions, suggestions, holds, and failures of quests and errands belonging to one channel. */
export const ReadChannelRequests = Schema.TaggedStruct("ReadChannelRequests", {
  outpostId: Schema.NullOr(WorkspaceId),
  realmId: RealmId,
});

/** Every channel-request query schema, spread into the main Request union. */
export const channelRequests = [ReadChannelRequests] as const;

/** Result schemas for channel-request queries, spread into Results. */
export const channelRequestResults = {
  ReadChannelRequests: ChannelRequestsView,
} as const;
