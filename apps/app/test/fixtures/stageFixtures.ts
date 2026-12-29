import {
  type MissionDetail,
  MissionId,
  type MissionSummary,
  type Request,
  ThreadId,
  type ThreadSummary,
  type ThreadView,
  WorkspaceId,
} from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { act, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ServiceClient } from "../../src/foundation/client";
import { allMissions, listedMissions } from "../../src/foundation/queries";
import { ThemeProvider } from "../../src/foundation/theme";
import { useServiceQuery } from "../../src/foundation/useServiceQuery";
import { Stage, type StageProps } from "../../src/shell/stage";
import { flush } from "./fakeRealmHost";
import { createStandInRoot } from "./standInRoot";

// A fake host and the quests, errands and requests that the stage tests draw the wide window from: the Outpost "outpost-a" with the quests "calm" and "busy", the errands of "calm", and the channel.

const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const noExchange = { owner: null, reply: null };
export const outpostId = WorkspaceId.make("outpost-a");
export const noop = () => {};

const questOf = (id: string, overrides: Partial<MissionSummary> = {}): MissionSummary => ({
  budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
  consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zeroTokens, turns: 1, unpricedTurns: 0 },
  harness: "claude",
  id: MissionId.make(id),
  isEmpty: false,
  isTitleByUser: true,
  lastActivityAt: 2_000,
  lastExchange: noExchange,
  model: "default",
  prompt: null,
  ritual: null,
  runningCount: 0,
  state: "Resting",
  threadCount: 1,
  title: `Quest ${id}`,
  topThreadId: ThreadId.make(`top-${id}`),
  usage: zeroTokens,
  workspaceId: outpostId,
  workspaceName: "Outpost A",
  ...overrides,
});

const threadActions = { canOpenBeneath: false, canResume: false, canStop: false, isInTurn: false };

const threadViewOf = (id: string, title: string, overrides: Partial<ThreadView> = {}): ThreadView => ({
  accountId: null,
  accountLabel: "",
  actions: threadActions,
  blocker: null,
  depth: 0,
  effort: "default",
  failure: null,
  harness: "claude",
  id: ThreadId.make(id),
  model: "default",
  ownCopy: null,
  parentId: null,
  state: "Resting",
  title,
  turnHarness: null,
  turnModel: null,
  waitingCount: 0,
  workspace: null,
  ...overrides,
});

const threadSummaryOf = (id: string, title: string, overrides: Partial<ThreadSummary> = {}): ThreadSummary => ({
  depth: 0,
  harness: "claude",
  id: ThreadId.make(id),
  isAside: false,
  isEmpty: false,
  isOpenedByAgent: false,
  lastActivityAt: 2_000,
  lastExchange: noExchange,
  model: "default",
  openedAt: 1_000,
  parentId: null,
  shownState: "Resting",
  state: "Resting",
  title,
  waitingCount: 0,
  ...overrides,
});

const detailOf = (
  mission: MissionSummary,
  thread: ThreadView,
  threads: ReadonlyArray<ThreadSummary>,
  overrides: Partial<MissionDetail> = {},
): MissionDetail => ({
  activities: [],
  budgetEvents: [],
  budgetStop: null,
  chatter: [],
  handovers: [],
  loreChanges: [],
  loreGauge: { count: 0, isOverWarning: false, tokens: 0, warningPercent: 80, windowTokens: 200_000 },
  messages: [],
  mission,
  questions: [],
  suggestions: [],
  thread,
  threads,
  ...overrides,
});

/** The quest the stage stands on, its errands, and the channel's own conversation. */
export const calm = questOf("calm");
export const busy = questOf("busy");
/** A quest put away: its read answers, and no listing of open quests holds it. */
export const shelved = questOf("shelved", { state: "Archived" });
export const errandOne = threadSummaryOf("errand-one", "Errand one", { depth: 1, parentId: ThreadId.make("top-calm") });
export const errandTwo = threadSummaryOf("errand-two", "Errand two", { depth: 1, parentId: ThreadId.make("top-calm") });
const channelMission = questOf("gm-a", { topThreadId: ThreadId.make("gm-thread-a") });
const calmDetail = detailOf(calm, threadViewOf("top-calm", calm.title), [
  threadSummaryOf("top-calm", calm.title),
  errandOne,
  errandTwo,
]);
const busyDetail = detailOf(busy, threadViewOf("top-busy", busy.title), [threadSummaryOf("top-busy", busy.title)]);
const channelDetail = detailOf(channelMission, threadViewOf("gm-thread-a", "Chronicler"), [
  threadSummaryOf("gm-thread-a", "Chronicler"),
]);
const errandViewOf = (id: string, title: string) => threadViewOf(id, title, { parentId: ThreadId.make("top-calm") });
const errandOneDetail = detailOf(calm, errandViewOf("errand-one", "Errand one"), [
  threadSummaryOf("top-calm", calm.title),
  errandOne,
  errandTwo,
]);
const errandTwoDetail = detailOf(calm, errandViewOf("errand-two", "Errand two"), errandOneDetail.threads);

/** The answers the fake host holds, keyed as the stage asks: the mission and thread each read names. */
export const reads: Record<string, MissionDetail> = {
  "busy|": busyDetail,
  "busy|top-busy": busyDetail,
  "calm|": calmDetail,
  "calm|errand-one": errandOneDetail,
  "calm|errand-two": errandTwoDetail,
  "calm|top-calm": calmDetail,
  "gm-a|": channelDetail,
  "shelved|": detailOf(shelved, threadViewOf("top-shelved", shelved.title), [
    threadSummaryOf("top-shelved", shelved.title),
  ]),
};
reads["shelved|top-shelved"] = reads["shelved|"] as MissionDetail;

/** A fake host answering what the stage asks: the listings, each read, and the channel's own place. */
export const connectHost = async () => {
  let handlers: TransportHandlers | null = null;
  const open: OpenTransport = (next) => {
    handlers = next;
    queueMicrotask(next.onOpen);
    return {
      close: () => {},
      isOpen: true,
      send: (raw) => {
        const frame = JSON.parse(raw) as { readonly id: string; readonly request: Request };
        queueMicrotask(() => {
          const succeed = (value: unknown) =>
            handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value }));
          const refuse = (message: string) =>
            handlers?.onText(JSON.stringify({ _tag: "Failure", error: { kind: "NotFound", message }, id: frame.id }));
          const { request } = frame;
          if (request._tag === "ListMissions") {
            succeed({
              missions: request.isArchived ? [] : [calm, busy],
              workspaces: [],
            });
          } else if (request._tag === "ReadGuildmaster") {
            succeed({ missionId: "gm-a", threadId: "gm-thread-a" });
          } else if (request._tag === "ReadMission") {
            const detail = reads[`${request.missionId}|${request.threadId ?? ""}`];
            if (detail === undefined) refuse("No such mission.");
            else succeed(detail);
          } else if (request._tag === "ReadJournal") {
            const { missionId } = request;
            succeed({ briefing: "", briefingTokens: 0, entries: [], limit: 2_000, missionId, version: 1 });
          } else if (request._tag === "ReadThreadAnchors") {
            succeed([]);
          } else {
            refuse(`No answer for ${request._tag}.`);
          }
        });
      },
    };
  };
  return { client: await ServiceClient.connectThrough(open, "stage") };
};

/**
 * Reads the given requests into the shared query cache, so the static render that follows can draw their answers: the
 * test setup renders static markup, where effects do not run and no query would load by itself.
 */
function QueryProbe({ client, requests }: { client: ServiceClient; requests: ReadonlyArray<Request> }) {
  // biome-ignore lint/correctness/useHookAtTopLevel: the probe mounts once with a fixed list, so the hooks run in one order.
  for (const request of requests) useServiceQuery(client, request);
  return null;
}

export const prime = async (client: ServiceClient, requests: ReadonlyArray<Request>) => {
  const root = createStandInRoot();
  root.render(createElement(QueryProbe, { client, requests }));
  await act(async () => {
    await flush();
  });
  root.unmount();
};

// A window wide enough for a docked sidebar, and the requests their conversations read.
export const wideWindow = { fontScale: 1, height: 900, scale: 1, width: 1600 };
export const channelRequests: ReadonlyArray<Request> = [
  listedMissions,
  allMissions,
  { _tag: "ReadGuildmaster", channelId: outpostId },
  { _tag: "ReadMission", missionId: MissionId.make("gm-a"), threadId: null },
];
export const requestsOf = (mission: MissionSummary): ReadonlyArray<Request> => [
  ...channelRequests,
  { _tag: "ReadMission", missionId: mission.id, threadId: null },
  { _tag: "ReadMission", missionId: mission.id, threadId: mission.topThreadId },
  { _tag: "ReadThreadAnchors", threadId: mission.topThreadId },
  { _tag: "ReadThreadAnchors", threadId: ThreadId.make("gm-thread-a") },
];

/** The stage of the fake Outpost under the theme, as the window draws it. */
export const stageElementOf = (client: ServiceClient, overrides: Partial<StageProps> = {}) =>
  createElement(
    ThemeProvider,
    null,
    createElement(Stage, {
      client,
      listedChannel: { id: "outpost-a", name: "Outpost A" },
      missionId: null,
      onOpenChannel: noop,
      onOpenErrand: noop,
      onOpenMission: noop,
      onOpenThread: noop,
      openThread: null,
      ...overrides,
    }),
  );

export const markupOf = (client: ServiceClient, overrides: Partial<StageProps> = {}) =>
  renderToStaticMarkup(stageElementOf(client, overrides));
