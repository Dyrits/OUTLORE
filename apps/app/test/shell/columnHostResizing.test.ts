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
import { Dimensions } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import { ServiceClient } from "../../src/foundation/client";
import { allMissions, listedMissions } from "../../src/foundation/queries";
import { ThemeProvider } from "../../src/foundation/theme";
import { useServiceQuery } from "../../src/foundation/useServiceQuery";
import { ColumnHost, type ColumnHostProps } from "../../src/shell/columns";
import { publishErrandPanelButton } from "../../src/shell/columns/errandPanelButton";
import {
  createMemoryViewStorage,
  defaultOutpostView,
  type OutpostView,
  type Place,
  rememberErrandPanelOpen,
  saveOutpostView,
} from "../../src/shell/outpostViews";
import { TopBar } from "../../src/shell/topBar";
import { flush } from "../fixtures/fakeRealmHost";
import { createStandInRoot } from "../fixtures/standInRoot";

// The host's own drawing of task 08: the Expand buttons, the Equal widths button, the resizers on the edges, and
// that none of it shows while one column stands alone. columnHost.test.ts holds the rest of the host and is past its
// size limit, so these stand in a file of their own, as columnPlanInvariants.test.ts does for the plan.

const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const noExchange = { owner: null, reply: null };
const outpostId = WorkspaceId.make("outpost-a");
const noop = () => {};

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

const channelMission = questOf("gm-a", { topThreadId: ThreadId.make("gm-thread-a") });
const channelDetail = detailOf(channelMission, threadViewOf("gm-thread-a", "Chronicler"), [
  threadSummaryOf("gm-thread-a", "Chronicler"),
]);

const reads: Record<string, MissionDetail> = {
  "gm-a|": channelDetail,
};

const connectHost = async () => {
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
          if (request._tag === "ListMissions") succeed({ missions: [], workspaces: [] });
          else if (request._tag === "ReadGuildmaster") succeed({ missionId: "gm-a", threadId: "gm-thread-a" });
          else if (request._tag === "ReadMission") {
            const detail = reads[`${request.missionId}|${request.threadId ?? ""}`];
            if (detail === undefined) refuse("No such mission.");
            else succeed(detail);
          } else if (request._tag === "ReadThreadAnchors") succeed([]);
          else refuse(`No answer for ${request._tag}.`);
        });
      },
    };
  };
  return { client: await ServiceClient.connectThrough(open, "column-host-resizing") };
};

function QueryProbe({ client, requests }: { client: ServiceClient; requests: ReadonlyArray<Request> }) {
  // biome-ignore lint/correctness/useHookAtTopLevel: the probe mounts once with a fixed list, so the hooks run in one order.
  for (const request of requests) useServiceQuery(client, request);
  return null;
}

const prime = async (client: ServiceClient, requests: ReadonlyArray<Request>) => {
  const root = createStandInRoot();
  root.render(createElement(QueryProbe, { client, requests }));
  await act(async () => {
    await flush();
  });
  root.unmount();
};

const wideWindow = { fontScale: 1, height: 900, scale: 1, width: 1600 };
const channelRequests: ReadonlyArray<Request> = [
  listedMissions,
  allMissions,
  { _tag: "ReadGuildmaster", channelId: outpostId },
  { _tag: "ReadMission", missionId: MissionId.make("gm-a"), threadId: null },
];

const markupOf = (client: ServiceClient, overrides: Partial<ColumnHostProps> = {}) =>
  renderToStaticMarkup(
    createElement(
      ThemeProvider,
      null,
      createElement(ColumnHost, {
        client,
        listedChannel: { id: "outpost-a", name: "Outpost A" },
        missionId: null,
        onOpenErrand: noop,
        onOpenMission: noop,
        onOpenThread: noop,
        openThread: null,
        questTabMemory: { current: null },
        ...overrides,
      }),
    ),
  );

describe("the host's resizing and expanding buttons", () => {
  // The place the columns stand on: the default Realm's host and the listed Outpost, as the memory of task 07 computes it.
  const place: Place = { hostKey: "local", outpostId: "outpost-a", realmId: "iskios" };
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  // A static render opens on the view the device store holds, so the panels on it are the only way in.
  const openOnDeviceView = (view: OutpostView, isErrandPanelOpen = false) => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: createMemoryViewStorage() });
    saveOutpostView(place, view);
    rememberErrandPanelOpen(isErrandPanelOpen);
  };

  afterEach(() => {
    if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
    else Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  });

  it("offers each column's Expand beside its Fold, the Equal widths button, and a resizer on each edge", async () => {
    Dimensions.set({ window: wideWindow });
    openOnDeviceView(defaultOutpostView, true);
    const { client } = await connectHost();
    await prime(client, channelRequests);
    const markup = markupOf(client);
    for (const expected of [
      'aria-label="Expand the channel"',
      'aria-label="Expand the quest"',
      'aria-label="Expand the errand"',
      'aria-label="Fold the channel"',
      'aria-label="Fold the quest"',
      'aria-label="Fold the errand"',
    ]) {
      expect(markup).toContain(expected);
    }
    // In Islands, Equal widths is rendered inside TopBar's control row beside Show/Hide errands so they never overlap.
    publishErrandPanelButton({ isShown: true, needsOwner: false, onEqualizeWidths: noop, onToggle: noop });
    try {
      const topBarMarkup = renderToStaticMarkup(
        createElement(
          ThemeProvider,
          null,
          createElement(TopBar, { details: null, sidebar: { isPinned: false, onToggle: noop, side: "right" } }),
        ),
      );
      expect(topBarMarkup).toContain('aria-label="Equal widths"');
      expect(topBarMarkup).toContain('aria-expanded="true"');
      expect(topBarMarkup.indexOf('aria-label="Equal widths"')).toBeLessThan(
        topBarMarkup.indexOf('aria-label="Hide errands"'),
      );
    } finally {
      publishErrandPanelButton(null);
    }
    // The channel's Expand stands before its Fold, and nothing offers Shrink while nothing is expanded.
    expect(markup.indexOf('aria-label="Expand the channel"')).toBeLessThan(
      markup.indexOf('aria-label="Fold the channel"'),
    );
    for (const shrink of ["Shrink the channel", "Shrink the quest", "Shrink the errand"]) {
      expect(markup).not.toContain(`aria-label="${shrink}"`);
    }
    // A resizer on the edge between each two neighbouring shown columns: two for three columns.
    expect(markup.match(/Resize the columns/g)?.length).toBe(2);
    client.close();
  });

  it("offers nothing to resize or expand while one column shows alone", async () => {
    Dimensions.set({ window: wideWindow });
    openOnDeviceView({ ...defaultOutpostView, isQuestPanelShown: false });
    const { client } = await connectHost();
    await prime(client, channelRequests);
    const markup = markupOf(client);
    for (const absent of [
      'aria-label="Expand the channel"',
      'aria-label="Fold the channel"',
      'aria-label="Equal widths"',
      'aria-label="Resize the columns"',
    ]) {
      expect(markup).not.toContain(absent);
    }
    client.close();
  });
});
