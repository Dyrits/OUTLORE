import { MissionId, ThreadId, ThreadSummary } from "@outlore/contracts";
import { Schema } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { leafOf, saveArrangement } from "../../src/shell/arrangement";
import { openPane } from "../../src/shell/arrangement/arrangement";
import { createMemoryArrangementStorage } from "../../src/shell/arrangement/arrangementStore";
import type { Location, NavigationEvent } from "../../src/shell/location";
import { type PhoneQuestDetail, usePhonePanes } from "../../src/shell/usePhonePanes";
import { connectFakeHost, makeRealm } from "../fixtures/fakeRealmHost";
import { mountRealmWindow } from "../fixtures/mountedRealmWindow";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.unstubAllGlobals();
});

const errand = Schema.decodeUnknownSync(ThreadSummary)({
  depth: 1,
  harness: "claude",
  id: "errand",
  isAside: false,
  isOpenedByAgent: false,
  lastActivityAt: 0,
  lastExchange: { owner: null, reply: null },
  model: "default",
  openedAt: 0,
  parentId: "top-split",
  shownState: "Underway",
  state: "Underway",
  title: "Changelog",
  waitingCount: 0,
});

const detailOf = (id: string, threads: PhoneQuestDetail["threads"]): PhoneQuestDetail => ({
  mission: { id: MissionId.make(id), title: id, topThreadId: ThreadId.make(`top-${id}`) },
  threads,
});

const details = new Map(
  [detailOf("split", [errand]), detailOf("single", [])].map((entry) => [entry.mission.id, entry]),
);

const usePanesOf = (location: Location, dispatch: (event: NavigationEvent) => void) =>
  usePhonePanes({
    dispatch,
    hostKey: "studio",
    location,
    questDetail: location.openMission === null ? null : (details.get(location.openMission) ?? null),
  });

// The device's store, with one quest the desktop split in two: its own pane and the pane of an errand it still lists.
const mountPanes = async () => {
  vi.stubGlobal("localStorage", createMemoryArrangementStorage());
  saveArrangement("studio", "split", {
    arrangement: openPane(leafOf("top-split"), "top-split", "errand"),
    folded: [],
    recency: ["errand", "top-split"],
  });
  const host = await connectFakeHost("studio", [makeRealm({ id: "iskios", name: "Iskios" })]);
  const mounted = await mountRealmWindow({ client: host.client, hostId: "studio" }, usePanesOf);
  cleanups.push(mounted.unmount, () => host.client.close());
  const openQuest = (id: string) =>
    mounted.perform((view) => view.dispatch({ id: null, missionId: MissionId.make(id), type: "thread" }));
  return { mounted, openQuest };
};

describe("showing the panes sheet of the quest on show", () => {
  it("lists the panes of a quest saved with several", async () => {
    const { mounted, openQuest } = await mountPanes();
    await openQuest("split");
    expect(mounted.viewOf().extra.isSheetOpen).toBe(true);
    expect(mounted.viewOf().extra.sheetRows.map((row) => row.paneId)).toEqual(["top-split", "errand"]);
  });

  it("drops the previous quest's sheet when a quest with one pane opens", async () => {
    const { mounted, openQuest } = await mountPanes();
    await openQuest("split");
    await openQuest("single");
    expect(mounted.viewOf().extra.isSheetOpen).toBe(false);
    expect(mounted.viewOf().extra.sheetTitle).toBeNull();
  });
});
