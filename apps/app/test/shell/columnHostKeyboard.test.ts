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
import {
  createMemoryViewStorage,
  defaultOutpostView,
  type OutpostView,
  type Place,
  rememberErrandPanelOpen,
  saveOutpostView,
} from "../../src/shell/outpostViews";
import { flush } from "../fixtures/fakeRealmHost";
import { createStandInRoot } from "../fixtures/standInRoot";

// The Tab order of the columns the window draws (realm-workspaces, task 63): it follows the drawing, so the markup is
// read in order: the columns from the left, and in each its left notches, its content and its right notches.

const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const noExchange = { owner: null, reply: null };
const outpostId = WorkspaceId.make("outpost-a");
const noop = () => {};
const threadActions = { canOpenBeneath: false, canResume: false, canStop: false, isInTurn: false };

const missionOf = (id: string, title: string): MissionSummary => ({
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
  title,
  topThreadId: ThreadId.make(`top-${id}`),
  usage: zeroTokens,
  workspaceId: outpostId,
  workspaceName: "Outpost A",
});

const threadViewOf = (id: string, title: string): ThreadView => ({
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
});

const threadSummaryOf = (id: string, title: string): ThreadSummary => ({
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
});

const channelDetail: MissionDetail = {
  activities: [],
  budgetEvents: [],
  budgetStop: null,
  chatter: [],
  handovers: [],
  loreChanges: [],
  loreGauge: { count: 0, isOverWarning: false, tokens: 0, warningPercent: 80, windowTokens: 200_000 },
  messages: [],
  mission: missionOf("gm-a", "Chronicler"),
  questions: [],
  suggestions: [],
  thread: threadViewOf("gm-thread-a", "Chronicler"),
  threads: [threadSummaryOf("gm-thread-a", "Chronicler")],
};

/** A fake host with one quest in the Outpost and the Chronicler's conversation: enough to draw the channel and the lists. */
const connectFakeHost = async () => {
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
            succeed({ missions: request.isArchived ? [] : [missionOf("calm", "Quest calm")], workspaces: [] });
          } else if (request._tag === "ReadGuildmaster") succeed({ missionId: "gm-a", threadId: "gm-thread-a" });
          else if (request._tag === "ReadMission") {
            // The channel's own conversation is the only read answered: a quest never opens in these columns.
            if (request.missionId === "gm-a" && request.threadId === null) succeed(channelDetail);
            else refuse("No such mission.");
          } else if (request._tag === "ReadThreadAnchors") succeed([]);
          else refuse(`No answer for ${request._tag}.`);
        });
      },
    };
  };
  return { client: await ServiceClient.connectThrough(open, "column-host-keyboard") };
};

function QueryProbe({ client, requests }: { client: ServiceClient; requests: ReadonlyArray<Request> }) {
  // biome-ignore lint/correctness/useHookAtTopLevel: the probe mounts once with a fixed list, so the hooks run in one order.
  for (const request of requests) useServiceQuery(client, request);
  return null;
}

/** Reads the channel's requests into the query cache, so the static render that follows can draw their answers. */
const prime = async (client: ServiceClient) => {
  const root = createStandInRoot();
  const requests: ReadonlyArray<Request> = [
    listedMissions,
    allMissions,
    { _tag: "ReadGuildmaster", channelId: outpostId },
    { _tag: "ReadMission", missionId: MissionId.make("gm-a"), threadId: null },
  ];
  root.render(createElement(QueryProbe, { client, requests }));
  await act(async () => {
    await flush();
  });
  root.unmount();
};

const wideWindow = { fontScale: 1, height: 900, scale: 1, width: 1600 };
const markupOf = (client: ServiceClient) =>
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
      } satisfies ColumnHostProps),
    ),
  );

/** The markup of the columns as the device's view opens them. */
const markupOnDeviceView = async (view: OutpostView) => {
  Dimensions.set({ window: wideWindow });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: createMemoryViewStorage() });
  saveOutpostView(place, view);
  rememberErrandPanelOpen(false);
  const { client } = await connectFakeHost();
  await prime(client);
  const markup = markupOf(client);
  client.close();
  return markup;
};

// The place the columns stand on: the default Realm's host and the listed Outpost, as the memory of task 07 computes it.
const place: Place = { hostKey: "local", outpostId: "outpost-a", realmId: "iskios" };
const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

afterEach(() => {
  if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
  else Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
});

/** The opening tag of the element with an id, as the markup draws it. */
const tagOf = (markup: string, id: string): string => {
  const tag = new RegExp(`<[a-z]+[^>]*\\bid="${id}"[^>]*>`).exec(markup)?.[0];
  if (tag === undefined) throw new Error(`No element with the id ${id} in the markup.`);
  return tag;
};

describe("the Tab order of the columns", () => {
  it("reaches the channel before the quest panel, and each button and list place by the id a gesture gives the focus to", async () => {
    const markup = await markupOnDeviceView(defaultOutpostView);
    expect(markup.indexOf('id="column-channel"')).toBeLessThan(markup.indexOf('id="column-quest"'));
    for (const id of [
      "expand-channel",
      "expand-quest",
      "panel-quest",
      "panel-list-search-quests",
      "panel-list-row-quests-calm",
    ]) {
      expect(markup).toContain(`id="${id}"`);
    }
  });

  it("reaches a column's right notches after its content, as the channel's when it stands alone", async () => {
    const markup = await markupOnDeviceView({ ...defaultOutpostView, isQuestPanelShown: false });
    const channel = markup.indexOf('id="column-channel"');
    const newQuest = markup.indexOf('id="new:quest"');
    expect(channel).toBeLessThan(newQuest);
    expect(newQuest).toBeLessThan(markup.indexOf('id="list:quests"'));
  });

  it("reaches a column's left notch before its content, as the channel's on the quest panel", async () => {
    const markup = await markupOnDeviceView({ ...defaultOutpostView, foldedColumns: ["channel"] });
    expect(markup.indexOf('id="column-notch-channel"')).toBeLessThan(markup.indexOf('id="column-quest"'));
  });

  it("names each column's frame, which takes the focus by request without standing in the Tab order", async () => {
    const markup = await markupOnDeviceView(defaultOutpostView);
    for (const [kind, name] of [
      ["channel", "Channel"],
      ["quest", "Quest panel"],
    ] as const) {
      const tag = tagOf(markup, `column-${kind}`);
      expect(tag).toContain(`aria-label="${name}"`);
      expect(tag).toContain('role="group"');
      expect(tag).toContain('tabindex="-1"');
    }
  });
});
