import { MissionId, type MissionSummary, ThreadId, WorkspaceId } from "@outlore/contracts";

const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };

/** A Resting quest of an Outpost, with only what a case names changed. */
export const missionSummaryOf = (
  id: string,
  workspaceId: string | null,
  overrides: Partial<MissionSummary> = {},
): MissionSummary => ({
  budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
  consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zeroTokens, turns: 1, unpricedTurns: 0 },
  harness: "claude",
  id: MissionId.make(id),
  isEmpty: false,
  isTitleByUser: true,
  lastActivityAt: 2_000,
  lastExchange: { owner: null, reply: null },
  model: "default",
  prompt: null,
  ritual: null,
  runningCount: 0,
  state: "Resting",
  threadCount: 1,
  title: `Quest ${id}`,
  topThreadId: ThreadId.make(`top-${id}`),
  usage: zeroTokens,
  workspaceId: workspaceId === null ? null : WorkspaceId.make(workspaceId),
  workspaceName: workspaceId,
  ...overrides,
});
