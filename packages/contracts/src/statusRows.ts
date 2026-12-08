import { Schema } from "effect";
import { MissionId, ThreadId, WorkspaceId } from "./ids.ts";
import { MissionState } from "./suggestions.ts";

/** One quest or errand row shown in a Realm's Status view (realm-workspaces, Batch 2). */
export const StatusRow = Schema.Struct({
  at: Schema.Number,
  isErrand: Schema.Boolean,
  missionId: MissionId,
  news: Schema.NullOr(Schema.String),
  outpostId: Schema.NullOr(WorkspaceId),
  outpostName: Schema.NullOr(Schema.String),
  questTitle: Schema.String,
  status: MissionState,
  threadId: ThreadId,
  title: Schema.String,
});
export type StatusRow = typeof StatusRow.Type;
