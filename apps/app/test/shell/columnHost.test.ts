import {
  type MissionDetail,
  MissionId,
  type MissionSummary,
  type Request,
  ThreadId,
  type ThreadState,
  type ThreadSummary,
  type ThreadView,
  WorkspaceId,
} from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { act, createElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Dimensions } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import { ServiceClient } from "../../src/foundation/client";
import { allMissions, listedMissions } from "../../src/foundation/queries";
import { ThemeProvider } from "../../src/foundation/theme";
import { useServiceQuery } from "../../src/foundation/useServiceQuery";
import { ColumnHost, type ColumnHostProps, columnStateOfView } from "../../src/shell/columns";
import {
  errandNeedsOwnerOf,
  isSidebarDockedOf,
  missionNeedsOwnerOf,
  mountedColumnsOf,
  openingChangeOf,
  revealedColumnsOf,
  shownThreadIdsOf,
} from "../../src/shell/columns/columnHostRules";
import { columnPlanOf, shellSidebarOf } from "../../src/shell/columns/columnPlan";
import { closedColumn, foldedColumn, initialColumnState, revealedColumn } from "../../src/shell/columns/columnState";
import { useColumnMemory } from "../../src/shell/columns/useColumnMemory";
import { readLastOutpost } from "../../src/shell/lastOutpost";
import {
  createMemoryViewStorage,
  defaultOutpostView,
  type OutpostView,
  type Place,
  rememberErrandPanelOpen,
  saveOutpostView,
} from "../../src/shell/outpostViews";
import { rememberUnsentText } from "../../src/ui/unsentText";
import { flush } from "../fixtures/fakeRealmHost";
import { createStandInRoot } from "../fixtures/standInRoot";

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

/** The quest the columns stand on, its errands, and the channel's own conversation. */
const calm = questOf("calm");
const busy = questOf("busy");
const errandOne = threadSummaryOf("errand-one", "Errand one", { depth: 1, parentId: ThreadId.make("top-calm") });
const errandTwo = threadSummaryOf("errand-two", "Errand two", { depth: 1, parentId: ThreadId.make("top-calm") });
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
const errandOneDetail = detailOf(calm, threadViewOf("errand-one", "Errand one"), [
  threadSummaryOf("top-calm", calm.title),
  errandOne,
  errandTwo,
]);

/** The answers the fake host holds, keyed as the columns ask: the mission and thread each read names. */
const reads: Record<string, MissionDetail> = {
  "busy|": busyDetail,
  "busy|top-busy": busyDetail,
  "calm|": calmDetail,
  "calm|errand-one": errandOneDetail,
  "calm|top-calm": calmDetail,
  "gm-a|": channelDetail,
};

/** A fake host answering what the columns ask: the listings, each read, and the channel's own place. */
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
          } else if (request._tag === "ReadThreadAnchors") {
            succeed([]);
          } else {
            refuse(`No answer for ${request._tag}.`);
          }
        });
      },
    };
  };
  return { client: await ServiceClient.connectThrough(open, "column-host") };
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

const prime = async (client: ServiceClient, requests: ReadonlyArray<Request>) => {
  const root = createStandInRoot();
  root.render(createElement(QueryProbe, { client, requests }));
  await act(async () => {
    await flush();
  });
  root.unmount();
};

// A component that draws nothing, which mounts the columns' memory on a stand-in quest, so its effects run.
function LastOutpostProbe() {
  const [columns, setColumns] = useState(initialColumnState);
  const [, setQuestListShown] = useState(false);
  useColumnMemory({
    channelRequest: null,
    columns,
    errandsRequest: null,
    missionId: null,
    onOpenMission: noop,
    onOpenThread: noop,
    openCount: 0,
    openThread: null,
    quest: {
      allowedPaneIds: null,
      channel: { id: "outpost-a", name: "Outpost A" },
      detail: null,
      mission: null,
      missions: [],
      startFailure: null,
      startQuest: () => Promise.resolve(),
      threads: [],
      topThreadId: null,
    },
    questTabMemory: { current: null },
    setColumns,
    setQuestListShown,
    tabMemory: undefined,
  });
  return null;
}

// A window wide enough for three columns, and the requests their conversations read.
const wideWindow = { fontScale: 1, height: 900, scale: 1, width: 1600 };
const channelRequests: ReadonlyArray<Request> = [
  listedMissions,
  allMissions,
  { _tag: "ReadGuildmaster", channelId: outpostId },
  { _tag: "ReadMission", missionId: MissionId.make("gm-a"), threadId: null },
];
const requestsOf = (mission: MissionSummary): ReadonlyArray<Request> => [
  ...channelRequests,
  { _tag: "ReadMission", missionId: mission.id, threadId: null },
  { _tag: "ReadMission", missionId: mission.id, threadId: mission.topThreadId },
  { _tag: "ReadThreadAnchors", threadId: mission.topThreadId },
  { _tag: "ReadThreadAnchors", threadId: ThreadId.make("gm-thread-a") },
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

describe("what each opening does to the columns", () => {
  it("names an errand the window opened, and a quest by the count it raises", () => {
    const before = { openCount: 3, openThread: ThreadId.make("errand-one") };
    expect(openingChangeOf(before, { openCount: 4, openThread: ThreadId.make("errand-one") })).toEqual({
      isErrandOpened: false,
      isQuestOpened: true,
    });
    expect(openingChangeOf(before, { openCount: 3, openThread: ThreadId.make("errand-two") })).toEqual({
      isErrandOpened: true,
      isQuestOpened: false,
    });
    // An errand that closes, and a quest switch that keeps the errand, are not openings.
    expect(openingChangeOf(before, { openCount: 3, openThread: null })).toEqual({
      isErrandOpened: false,
      isQuestOpened: false,
    });
    expect(openingChangeOf(before, before)).toEqual({ isErrandOpened: false, isQuestOpened: false });
  });

  it("brings the quest panel back unfolded when a quest opens", () => {
    const folded = foldedColumn(closedColumn(initialColumnState, "quest"), "quest");
    const state = revealedColumnsOf(folded, { isErrandOpened: false, isQuestOpened: true });
    expect(state.isQuestPanelShown).toBe(true);
    expect(state.foldedColumns).toEqual([]);
  });

  it("brings the errand panel, and the quest panel with it, when an errand opens, a folded quest staying folded", () => {
    const folded = foldedColumn(closedColumn(initialColumnState, "errand"), "quest");
    const state = revealedColumnsOf(folded, { isErrandOpened: true, isQuestOpened: false });
    expect(state.isErrandPanelOpen).toBe(true);
    expect(state.isQuestPanelShown).toBe(true);
    expect(state.foldedColumns).toEqual(["quest"]);
    expect(state.lastPanel).toBe("errand");
  });

  it("keeps the state when the window opened nothing", () => {
    const state = foldedColumn(initialColumnState, "channel");
    expect(revealedColumnsOf(state, { isErrandOpened: false, isQuestOpened: false })).toBe(state);
  });
});

describe("which columns mount and which conversations show", () => {
  const wide = { islandGap: 0, isSidebarShownDocked: false, sidebarWidth: 284, windowWidth: 1600 };
  const narrow = { ...wide, windowWidth: 900 };

  it("says the sidebar stands docked beside the columns only in the docked mode and never hidden", () => {
    expect(isSidebarDockedOf({ isRailHidden: false, mode: "docked" })).toBe(true);
    expect(isSidebarDockedOf({ isRailHidden: true, mode: "docked" })).toBe(false);
    // An overlay, pinned or not, floats over the columns, whatever the width (task 07).
    expect(isSidebarDockedOf({ isRailHidden: false, mode: "overlay" })).toBe(false);
  });

  it("answers the shell's sidebar from the plan: tucked below 1400 px, the owner's width capped above it", () => {
    const chosen = { islandGap: 15, isSidebarShownDocked: true, railWidth: 400 } as const;
    const docked = shellSidebarOf({ ...chosen, windowWidth: 1600 });
    expect(docked).toEqual({ gap: 12, isDocked: true, sidebarWidth: 400 });
    // At 1400 px the sidebar takes the plan's least width, never under 240 px, and the gap yields to its own least.
    const atDock = shellSidebarOf({ ...chosen, windowWidth: 1400 });
    expect(atDock).toEqual({ gap: 4, isDocked: true, sidebarWidth: 240 });
    const tucked = shellSidebarOf({ ...chosen, windowWidth: 1300 });
    expect(tucked).toEqual({ gap: 15, isDocked: false, sidebarWidth: 0 });
    const hidden = shellSidebarOf({ islandGap: 15, isSidebarShownDocked: false, railWidth: 400, windowWidth: 1600 });
    expect(hidden.isDocked).toBe(false);
  });

  it("shows the errand button's dot only when an errand needs the owner", () => {
    const errand = (state: string) => ({ state: state as ThreadState });
    expect(errandNeedsOwnerOf([errand("Resting"), errand("Underway")])).toBe(false);
    expect(errandNeedsOwnerOf([errand("Resting"), errand("Attention")])).toBe(true);
    expect(errandNeedsOwnerOf([errand("Failed")])).toBe(true);
    expect(errandNeedsOwnerOf([{ isArchived: true, state: "Failed" }])).toBe(false);
    expect(missionNeedsOwnerOf("Waiting")).toBe(false);
    expect(missionNeedsOwnerOf("Attention")).toBe(true);
    expect(missionNeedsOwnerOf("Failed")).toBe(true);
  });

  it("mounts the channel and the quest panel, and the errand panel once it is open", () => {
    const open = { ...initialColumnState, isErrandPanelOpen: true };
    const plan = columnPlanOf({ ...wide, ...open });
    expect(mountedColumnsOf(open, plan, new Set())).toEqual(["channel", "quest", "errand"]);
    const closed = closedColumn(initialColumnState, "errand");
    expect(mountedColumnsOf(closed, columnPlanOf({ ...wide, ...closed }), new Set())).toEqual(["channel", "quest"]);
  });

  it("leaves a column the window never had room for out, and keeps one it has shown", () => {
    const open = { ...initialColumnState, isErrandPanelOpen: true };
    const plan = columnPlanOf({ ...narrow, ...open });
    expect(plan.away).toEqual(["errand"]);
    expect(mountedColumnsOf(open, plan, new Set())).toEqual(["channel", "quest"]);
    expect(mountedColumnsOf(open, plan, new Set(["errand"]))).toEqual(["channel", "quest", "errand"]);
  });

  it("mounts the channel alone once the quest panel is closed", () => {
    const closed = closedColumn(initialColumnState, "quest");
    expect(mountedColumnsOf(closed, columnPlanOf({ ...wide, ...closed }), new Set())).toEqual(["channel"]);
  });

  it("names the conversations the shown columns hold, and none for a column on its list", () => {
    const shown = ["channel", "quest", "errand"] as const;
    const questThread = ThreadId.make("top-calm");
    const errandThread = ThreadId.make("errand-one");
    expect(shownThreadIdsOf(shown, { errandThreadId: errandThread, questThreadId: questThread })).toEqual([
      questThread,
      errandThread,
    ]);
    expect(shownThreadIdsOf(shown, { errandThreadId: errandThread, questThreadId: null })).toEqual([errandThread]);
    expect(shownThreadIdsOf(["channel"], { errandThreadId: errandThread, questThreadId: questThread })).toEqual([]);
  });
});

describe("the columns the wide window draws", () => {
  it("shows the channel and the quest panel's list when no quest is open", async () => {
    Dimensions.set({ window: wideWindow });
    const { client } = await connectHost();
    await prime(client, channelRequests);
    const markup = markupOf(client);
    for (const expected of ["Tell Chronicler what you need.", "+ New quest", "Quest calm", "Quest busy"]) {
      expect(markup).toContain(expected);
    }
    expect(markup).toContain('aria-label="Close the quest panel"');
    client.close();
  });

  it("keeps the text typed in the channel's composer while the quest switches", async () => {
    Dimensions.set({ window: wideWindow });
    rememberUnsentText("gm-thread-a", "words for the channel");
    const { client } = await connectHost();
    await prime(client, [...requestsOf(calm), ...requestsOf(busy)]);
    const withCalm = markupOf(client, { missionId: calm.id, openCount: 1 });
    expect(withCalm).toContain("words for the channel");
    expect(withCalm).toContain("Quest calm");
    // The other quest opens in the same Outpost: the channel's composer holds the same words.
    const withBusy = markupOf(client, { missionId: busy.id, openCount: 2 });
    expect(withBusy).toContain("words for the channel");
    expect(withBusy).toContain("Quest busy");
    client.close();
  });

  it("keeps the text typed in the quest's composer while the errand switches", async () => {
    Dimensions.set({ window: wideWindow });
    rememberUnsentText("thread:top-calm", "words for the quest");
    const { client } = await connectHost();
    await prime(client, requestsOf(calm));
    const firstErrand = markupOf(client, {
      missionId: calm.id,
      openCount: 1,
      openThread: errandOne.id,
    });
    expect(firstErrand).toContain("words for the quest");
    const secondErrand = markupOf(client, {
      missionId: calm.id,
      openCount: 1,
      openThread: errandTwo.id,
    });
    expect(secondErrand).toContain("words for the quest");
    client.close();
  });
});

describe("folding the columns and the notches on their edges", () => {
  const wide = { islandGap: 0, isSidebarShownDocked: false, sidebarWidth: 284, windowWidth: 1600 };
  // The place the columns stand on: the default Realm's host and the listed Outpost, as the memory of task 07 computes it.
  const place: Place = { hostKey: "local", outpostId: "outpost-a", realmId: "iskios" };
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  // A static render opens on the view the device store holds, so the folds a place was left with are the only way in.
  const openOnDeviceView = (view: OutpostView, isErrandPanelOpen = false) => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: createMemoryViewStorage() });
    saveOutpostView(place, view);
    rememberErrandPanelOpen(isErrandPanelOpen);
  };

  afterEach(() => {
    if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
    else Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  });

  it("offers each column's Fold while two or more show", async () => {
    Dimensions.set({ window: wideWindow });
    const { client } = await connectHost();
    await prime(client, requestsOf(calm));
    const markup = markupOf(client, { missionId: calm.id });
    expect(markup).toContain('aria-label="Fold the channel"');
    expect(markup).toContain('aria-label="Fold the quest"');
    // The errand panel is closed on this device, so the errand column offers nothing.
    expect(markup).not.toContain('aria-label="Fold the errand"');
    client.close();
  });

  it("keeps a channel that was shown mounted while it is folded, and its notch brings it back unfolded", () => {
    const folded = foldedColumn(initialColumnState, "channel");
    const plan = columnPlanOf({ ...wide, ...folded });
    expect(plan.columns.map((column) => column.kind)).toEqual(["quest"]);
    expect(plan.away).toEqual(["channel"]);
    // The channel stays mounted out of sight, keeping the pane that holds its tab, scroll and draft.
    expect(mountedColumnsOf(folded, plan, new Set(["channel", "quest"]))).toEqual(["channel", "quest"]);
    // Its notch presses revealedColumn, so the same pane shows again, with the draft it never lost.
    const revealed = revealedColumn(folded, "channel");
    expect(columnPlanOf({ ...wide, ...revealed }).columns.map((column) => column.kind)).toEqual(["channel", "quest"]);
  });

  it("folds the channel: the quest column stands alone without a Fold, and the channel's notch is on its edge", async () => {
    Dimensions.set({ window: wideWindow });
    openOnDeviceView({ ...defaultOutpostView, foldedColumns: ["channel"] });
    const { client } = await connectHost();
    await prime(client, channelRequests);
    const markup = markupOf(client);
    expect(markup).toContain('aria-label="Open Outpost A"');
    for (const fold of ["Fold the channel", "Fold the quest", "Fold the errand"]) {
      expect(markup).not.toContain(`aria-label="${fold}"`);
    }
    client.close();
  });

  it("folds the quest with the errand shown: the quest's notch stands before the errand and brings the quest back", async () => {
    Dimensions.set({ window: wideWindow });
    const view: OutpostView = { ...defaultOutpostView, foldedColumns: ["quest"], questId: "calm" };
    openOnDeviceView(view, true);
    const { client } = await connectHost();
    await prime(client, [
      ...requestsOf(calm),
      { _tag: "ReadMission", missionId: calm.id, threadId: errandOne.id },
      { _tag: "ReadThreadAnchors", threadId: errandOne.id },
    ]);
    const markup = markupOf(client, { missionId: calm.id, openThread: errandOne.id });
    // The quest column is away with its quest open, so its notch names the quest; the errand column carries it.
    expect(markup).toContain('aria-label="Open Quest calm"');
    expect(markup).toContain('aria-label="Fold the errand"');
    expect(markup).not.toContain('aria-label="Fold the quest"');
    client.close();
    // Pressing the notch presses revealedColumn: the quest column back unfolded, between the channel and the errand.
    const state = columnStateOfView(view, true);
    expect(columnPlanOf({ ...wide, ...state }).columns.map((column) => column.kind)).toEqual(["channel", "errand"]);
    const revealed = revealedColumn(state, "quest");
    expect(columnPlanOf({ ...wide, ...revealed }).columns.map((column) => column.kind)).toEqual([
      "channel",
      "quest",
      "errand",
    ]);
  });

  it("with the errand panel closed, the Errands notch on the quest opens the errand list", async () => {
    Dimensions.set({ window: wideWindow });
    const { client } = await connectHost();
    await prime(client, requestsOf(calm));
    const markup = markupOf(client, { missionId: calm.id });
    // The quest column is the last one shown, so Errands hangs from its right edge.
    expect(markup).toContain('aria-label="Open Errands"');
    client.close();
    // A press opens the errand panel on its list: the panel back, no errand opened in it.
    expect(revealedColumn(initialColumnState, "errand").isErrandPanelOpen).toBe(true);
    openOnDeviceView({ ...defaultOutpostView, questId: "calm" }, true);
    const reopened = await connectHost();
    await prime(reopened.client, requestsOf(calm));
    const withErrands = markupOf(reopened.client, { missionId: calm.id });
    expect(withErrands).toContain("Errand one");
    expect(withErrands).toContain("Errand two");
    reopened.client.close();
  });

  it("the Quests notch on the channel opens the quest list, and a column shown alone has no Fold", async () => {
    Dimensions.set({ window: wideWindow });
    openOnDeviceView({ ...defaultOutpostView, isQuestPanelShown: false });
    const { client } = await connectHost();
    await prime(client, channelRequests);
    const markup = markupOf(client);
    // The channel alone: New quest and Quests hang from its right edge, and no column offers a Fold.
    expect(markup).toContain('aria-label="New quest"');
    expect(markup).toContain('aria-label="Open Quests"');
    for (const fold of ["Fold the channel", "Fold the quest", "Fold the errand"]) {
      expect(markup).not.toContain(`aria-label="${fold}"`);
    }
    client.close();
    // A press brings the quest panel back on its list: the panel shown, with no quest opened in it.
    expect(revealedColumn(closedColumn(initialColumnState, "quest"), "quest").isQuestPanelShown).toBe(true);
  });
});

describe("remembering the last Outpost", () => {
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

  afterEach(() => {
    if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
    else Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  });

  it("records the Outpost the columns stand on, which the window's Home opens on", async () => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: createMemoryViewStorage() });
    const root = createStandInRoot();
    root.render(createElement(LastOutpostProbe));
    await act(async () => {
      await flush();
    });
    expect(readLastOutpost({ hostKey: "local", realmId: "iskios" })).toEqual({
      id: "outpost-a",
      name: "Outpost A",
    });
    root.unmount();
  });
});
