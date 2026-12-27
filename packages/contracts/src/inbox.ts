import { Schema } from "effect";
import { MessageId, MissionId, QuestionId, SuggestionId, ThreadId, WorkspaceId } from "./ids.ts";

/** Why an item waits in a Realm's Inbox (realm-workspaces, Batch 2). */
export const InboxRowKind = Schema.Literals([
  "Question",
  "Suggestion",
  "BudgetHold",
  "ChatterHold",
  "Failure",
  "MissingFolder",
  "Unread",
]);
export type InboxRowKind = typeof InboxRowKind.Type;

/** What kind of conversation an Inbox row opens. */
export const InboxTargetKind = Schema.Literals(["Channel", "Quest", "Errand"]);
export type InboxTargetKind = typeof InboxTargetKind.Type;

/** One item that needs the owner in a Realm, with where to open it. */
export const InboxRow = Schema.Struct({
  at: Schema.Number,
  count: Schema.Number,
  kind: InboxRowKind,
  messageId: Schema.NullOr(MessageId),
  missionId: MissionId,
  outpostId: Schema.NullOr(WorkspaceId),
  /**
   * The start of what the row asks or reports: the question, the suggestion, the failure, or the newest unread message,
   * as written. Null for a hold, which has no words of its own; omitted by hosts that predate it.
   */
  preview: Schema.optional(Schema.NullOr(Schema.String)),
  questionId: Schema.NullOr(QuestionId),
  suggestionId: Schema.NullOr(SuggestionId),
  targetKind: InboxTargetKind,
  threadId: ThreadId,
  title: Schema.String,
});
export type InboxRow = typeof InboxRow.Type;

/** What a Realm's Inbox shows, newest first. */
export const InboxView = Schema.Struct({
  rows: Schema.Array(InboxRow),
});
export type InboxView = typeof InboxView.Type;

/**
 * How many rows of an Inbox need the owner: all but the unread messages (CHG-0954). The count a Realm's Crest dot shows,
 * whether the host counts it for a watch link or the app reads it from the selected host's Inbox (realm-workspaces, Batch 5).
 */
export const needsOwnerCountOf = (inbox: InboxView): number => inbox.rows.filter((row) => row.kind !== "Unread").length;
