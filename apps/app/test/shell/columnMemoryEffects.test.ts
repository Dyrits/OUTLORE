import { MissionId, type MissionSummary, ThreadId, type ThreadSummary } from "@outlore/contracts";
import { act, createElement, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { ColumnMemoryInput } from "../../src/shell/columns/columnMemoryInput";
import { type ColumnState, foldedColumn, initialColumnState } from "../../src/shell/columns/columnState";
import { useColumnMemory } from "../../src/shell/columns/useColumnMemory";
import type { ChannelRequest } from "../../src/shell/location";
import {
  createMemoryViewStorage,
  defaultOutpostView,
  loadOutpostView,
  type Place,
  rememberErrandPanelOpen,
  saveOutpostView,
} from "../../src/shell/outpostViews";
import { detailOf } from "../fixtures/conversation";
import { flush } from "../fixtures/fakeRealmHost";
import { missionSummaryOf } from "../fixtures/missionSummary";
import { createStandInRoot } from "../fixtures/standInRoot";

// What the columns' memory does in its effects (realm-workspaces, review fix A): the quest a place saved survives a
// restart until the owner presses the Outpost, a press never leaves its Outpost, and an errand opened again brings its
// panel back. The probe draws nothing; its hook runs on the memory store a test stands in for the device's.

const place: Place = { hostKey: "local", outpostId: "outpost-a", realmId: "iskios" };
const calm = MissionId.make("calm");
const errandOne = ThreadId.make("errand-one");

const questOf = (id: string, workspaceId: string) => missionSummaryOf(id, workspaceId);

type Window = {
  readonly areQuestsListed: boolean;
  readonly channelRequest: ChannelRequest | null;
  readonly errandOpenCount: number;
  readonly missionId: MissionId | null;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly openCount: number;
  readonly openThread: ThreadId | null;
  /** The errands the open quest's read lists, or null while it has not arrived. */
  readonly threads?: ReadonlyArray<ThreadSummary>;
};

const closedWindow: Window = {
  areQuestsListed: true,
  channelRequest: null,
  errandOpenCount: 0,
  missionId: null,
  missions: [questOf("calm", "outpost-a")],
  openCount: 0,
  openThread: null,
};

// One list for every render without errands, so that the memory's effects see no change.
const noThreads: ReadonlyArray<ThreadSummary> = [];

/** What the probe reports back: the columns' state, and the quests and errands the memory asked to open. */
type Seen = {
  columns: ColumnState;
  errands: Array<ThreadId | null>;
  /** Folds the quest column, as the owner does. */
  foldQuest: () => void;
  opened: MissionId[];
};

function MemoryProbe({ seen, window }: { seen: Seen; window: Window }) {
  const [columns, setColumns] = useState(initialColumnState);
  const [, setQuestListShown] = useState(false);
  seen.columns = columns;
  seen.foldQuest = () => setColumns((state) => foldedColumn(state, "quest"));
  const input: ColumnMemoryInput = {
    channelRequest: window.channelRequest,
    columns,
    errandOpenCount: window.errandOpenCount,
    errandsRequest: null,
    missionId: window.missionId,
    onOpenMission: (id) => seen.opened.push(id),
    onOpenThread: (id) => seen.errands.push(id),
    openCount: window.openCount,
    openThread: window.openThread,
    quest: {
      areQuestsListed: window.areQuestsListed,
      channel: { id: "outpost-a", name: "Outpost A" },
      detail: window.threads === undefined ? null : detailOf(window.threads, "top-calm"),
      mission: null,
      missions: window.missions,
      startFailure: null,
      startQuest: () => Promise.resolve(),
      threads: window.threads ?? noThreads,
      topThreadId: null,
    },
    questTabMemory: { current: null },
    setColumns,
    setQuestListShown,
    tabMemory: undefined,
  };
  useColumnMemory(input);
  return null;
}

describe("the columns' memory across a restart and an opening", () => {
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

  afterEach(() => {
    if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
    else Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  });

  const mount = () => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: createMemoryViewStorage() });
    const seen: Seen = { columns: initialColumnState, errands: [], foldQuest: () => {}, opened: [] };
    const root = createStandInRoot();
    const show = async (window: Window) => {
      root.render(createElement(MemoryProbe, { seen, window }));
      await act(async () => {
        await flush();
      });
    };
    return { root, seen, show };
  };

  it("keeps the saved quest of the Outpost the window opens on, and a press then brings it back", async () => {
    const { root, seen, show } = mount();
    saveOutpostView(place, { ...defaultOutpostView, questId: "calm" });
    // The restart: Home opens the channel with no quest open, and the place is saved as it shows.
    await show(closedWindow);
    expect(loadOutpostView(place).questId).toBe("calm");
    // The press on the Outpost reopens the quest.
    await show({ ...closedWindow, channelRequest: { isPointingAtChannel: false } });
    expect(seen.opened).toEqual([calm]);
    root.unmount();
  });

  it("saves the quest the owner opens or closes after the restart", async () => {
    const { root, show } = mount();
    saveOutpostView(place, { ...defaultOutpostView, questId: "calm" });
    await show(closedWindow);
    await show({ ...closedWindow, missionId: MissionId.make("busy"), openCount: 1 });
    expect(loadOutpostView(place).questId).toBe("busy");
    await show({ ...closedWindow, openCount: 1 });
    expect(loadOutpostView(place).questId).toBeNull();
    root.unmount();
  });

  it("drops a saved quest that was moved to another Outpost, and the press stays where it was made", async () => {
    const { root, seen, show } = mount();
    saveOutpostView(place, { ...defaultOutpostView, questId: "calm" });
    const moved = { ...closedWindow, missions: [questOf("calm", "outpost-b")] };
    await show(moved);
    await show({ ...moved, channelRequest: { isPointingAtChannel: false } });
    expect(seen.opened).toEqual([]);
    expect(loadOutpostView(place).questId).toBeNull();
    root.unmount();
  });

  it("keeps the saved quest of a press made before the quest listing loads, and reopens it once it has", async () => {
    const { root, seen, show } = mount();
    saveOutpostView(place, { ...defaultOutpostView, questId: "calm" });
    const press = { isPointingAtChannel: false };
    const unlisted = { ...closedWindow, areQuestsListed: false, missions: [] };
    await show(unlisted);
    // The press waits: no quest is dropped from the place, and none is opened while the listing is unknown.
    await show({ ...unlisted, channelRequest: press });
    expect(seen.opened).toEqual([]);
    expect(loadOutpostView(place).questId).toBe("calm");
    // The listing arrives with the quest: the same press reopens it.
    await show({ ...closedWindow, channelRequest: press });
    expect(seen.opened).toEqual([calm]);
    root.unmount();
  });

  it("reveals a saved hidden quest or closed errand panel when mounted on an explicit opening", async () => {
    const { root, seen, show } = mount();
    saveOutpostView(place, { ...defaultOutpostView, isQuestPanelShown: false });
    rememberErrandPanelOpen(false);
    await show({ ...closedWindow, errandOpenCount: 1, missionId: calm, openCount: 1, openThread: errandOne });
    expect(seen.columns.isQuestPanelShown).toBe(true);
    expect(seen.columns.isErrandPanelOpen).toBe(true);
    root.unmount();
  });

  it("brings a closed errand panel back when the open errand is opened again", async () => {
    const { root, seen, show } = mount();
    rememberErrandPanelOpen(false);
    const inErrand = { ...closedWindow, errandOpenCount: 0, missionId: calm, openCount: 0, openThread: errandOne };
    await show(inErrand);
    expect(seen.columns.isErrandPanelOpen).toBe(false);
    await show({ ...inErrand, errandOpenCount: 1 });
    expect(seen.columns.isErrandPanelOpen).toBe(true);
    root.unmount();
  });

  it("leaves a folded quest column folded when the window opens nothing new", async () => {
    const { root, seen, show } = mount();
    await show(closedWindow);
    const inErrand = { ...closedWindow, errandOpenCount: 1, missionId: calm, openCount: 1, openThread: errandOne };
    await show(inErrand);
    await act(async () => seen.foldQuest());
    await show({ ...inErrand, openThread: null });
    expect(seen.columns.foldedColumns).toContain("quest");
    root.unmount();
  });

  it("forgets a quest's errand once the owner goes back to the quest's list", async () => {
    const { root, show } = mount();
    const inErrand = { ...closedWindow, errandOpenCount: 1, missionId: calm, openCount: 1, openThread: errandOne };
    await show(inErrand);
    expect(loadOutpostView(place).errandByQuest).toEqual({ calm: "errand-one" });
    await show({ ...inErrand, openThread: null });
    expect(loadOutpostView(place).errandByQuest).toEqual({});
    root.unmount();
  });

  it("keeps a quest's errand when the quest is opened again, and reopens it", async () => {
    const { root, seen, show } = mount();
    const threads = [{ id: errandOne, isArchived: false } as ThreadSummary];
    const inErrand = { ...closedWindow, missionId: calm, openCount: 1, openThread: errandOne, threads };
    await show(inErrand);
    await show({ ...inErrand, openCount: 2, openThread: null });
    expect(seen.errands).toEqual([errandOne]);
    expect(loadOutpostView(place).errandByQuest).toEqual({ calm: "errand-one" });
    root.unmount();
  });

  it("keeps a quest's errand while the quest's read has not arrived", async () => {
    const { root, show } = mount();
    saveOutpostView(place, { ...defaultOutpostView, errandByQuest: { calm: "errand-one" } });
    await show({ ...closedWindow, missionId: calm, openCount: 1 });
    expect(loadOutpostView(place).errandByQuest).toEqual({ calm: "errand-one" });
    root.unmount();
  });

  it.each([
    ["reopens the errand a chosen quest last showed", false, [errandOne]],
    ["leaves a chosen quest on its errand list when the errand it last showed is archived", true, []],
  ])("%s", async (_behaviour, isArchived, reopened) => {
    const { root, seen, show } = mount();
    saveOutpostView(place, { ...defaultOutpostView, errandByQuest: { calm: "errand-one" } });
    const errand = { id: errandOne, isArchived } as ThreadSummary;
    await show({ ...closedWindow, missionId: calm, openCount: 1, threads: [errand] });
    expect(seen.errands).toEqual(reopened);
    root.unmount();
  });
});
