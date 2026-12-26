import { MissionId, ThreadId, ThreadSummary } from "@outlore/contracts";
import { Schema } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { keptOriginOf, type Location, type NavigationEvent } from "../../src/shell/location";
import {
  createMemoryViewStorage,
  listRecentQuestIds,
  loadOutpostView,
  type OutpostView,
  outpostViewsStorageKey,
  type Place,
  saveOutpostView,
} from "../../src/shell/outpostViews";
import { placeOfQuest, usePhoneViews } from "../../src/shell/usePhoneViews";
import { connectFakeHost, makeRealm } from "../fixtures/fakeRealmHost";
import { mountRealmWindow } from "../fixtures/mountedRealmWindow";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.unstubAllGlobals();
});

const errandOf = (id: string, parentId: string) =>
  Schema.decodeUnknownSync(ThreadSummary)({
    depth: 1,
    harness: "claude",
    id,
    isAside: false,
    isOpenedByAgent: false,
    lastActivityAt: 0,
    lastExchange: { owner: null, reply: null },
    model: "default",
    openedAt: 0,
    parentId,
    shownState: "Underway",
    state: "Underway",
    title: id,
    waitingCount: 0,
  });

// The quest detail the phone reads, with the errands its quests still list, archived ones among them.
const detailOf = (id: string, errands: ReadonlyArray<string>, archived: ReadonlyArray<string> = []) => ({
  mission: { id: MissionId.make(id), title: id, topThreadId: ThreadId.make(`top-${id}`) },
  threads: [
    ...errands.map((errand) => errandOf(errand, `top-${id}`)),
    ...archived.map((errand) => ({ ...errandOf(errand, `top-${id}`), isArchived: true })),
  ],
});

const details = new Map(
  [
    detailOf("quest-one", ["errand-one", "errand-two"], ["errand-old"]),
    detailOf("quest-borders", ["errand-three"]),
  ].map((entry) => [`${entry.mission.id}`, entry]),
);

// The listing, which names each quest's Outpost; the Borderlands' quest belongs to none.
const missions = [
  { id: MissionId.make("quest-one"), workspaceId: "outpost-one" },
  { id: MissionId.make("quest-borders"), workspaceId: null },
];

const useViewsOf = (location: Location, dispatch: (event: NavigationEvent) => void) =>
  usePhoneViews({
    dispatch,
    hostKey: "studio",
    location,
    missions,
    questDetail: location.openMission === null ? null : (details.get(`${location.openMission}`) ?? null),
    realmId: "iskios",
  });

const outpostPlace: Place = { hostKey: "studio", outpostId: "outpost-one", realmId: "iskios" };
const borderlandsPlace: Place = { hostKey: "studio", outpostId: null, realmId: "iskios" };

const viewWithErrand = (errandByQuest: Record<string, string>): OutpostView => ({
  channelTab: "missives",
  errandByQuest,
  foldedColumns: ["channel"],
  isQuestPanelShown: true,
  lastPanel: "quest",
  questId: "quest-elsewhere",
  questTab: null,
});

// A mounted phone over the device's own store, whose `prepare` runs once the store is in place.
const mountViews = async (prepare?: () => void) => {
  vi.stubGlobal("localStorage", createMemoryViewStorage());
  prepare?.();
  const host = await connectFakeHost("studio", [makeRealm({ id: "iskios", name: "Iskios" })]);
  const mounted = await mountRealmWindow({ client: host.client, hostId: "studio" }, useViewsOf);
  cleanups.push(mounted.unmount, () => host.client.close());
  const openQuest = (id: string, threadId: string | null) =>
    mounted.perform((view) =>
      view.dispatch({
        id: threadId === null ? null : ThreadId.make(threadId),
        missionId: MissionId.make(id),
        type: "thread",
      }),
    );
  const savedViewOf = (place: Place) => loadOutpostView(place);
  return { mounted, openQuest, savedViewOf };
};

describe("the place a quest's view lives in", () => {
  it("names the Outpost the listing gives the quest, or the Borderlands when it gives none", () => {
    expect(placeOfQuest(missions, { hostKey: "studio", realmId: "iskios" }, MissionId.make("quest-one"))).toEqual(
      outpostPlace,
    );
    expect(placeOfQuest(missions, { hostKey: "studio", realmId: "iskios" }, MissionId.make("quest-borders"))).toEqual(
      borderlandsPlace,
    );
  });

  it("is nowhere while the listing has not arrived or does not list the quest", () => {
    expect(placeOfQuest(null, { hostKey: "studio", realmId: "iskios" }, MissionId.make("quest-one"))).toBeNull();
    expect(placeOfQuest([], { hostKey: "studio", realmId: "iskios" }, MissionId.make("quest-one"))).toBeNull();
  });
});

describe("a quest opening on the errand its owner last opened in it", () => {
  it("reopens the quest on the errand its Outpost's view kept", async () => {
    const { mounted, openQuest } = await mountViews(() =>
      saveOutpostView(outpostPlace, viewWithErrand({ "quest-one": "errand-two" })),
    );
    await openQuest("quest-one", null);
    expect(mounted.viewOf().location.openThread).toBe(ThreadId.make("errand-two"));
  });

  it("keeps a thread the owner chose over the errand the view kept", async () => {
    const { mounted, openQuest } = await mountViews(() =>
      saveOutpostView(outpostPlace, viewWithErrand({ "quest-one": "errand-two" })),
    );
    await openQuest("quest-one", "errand-one");
    expect(mounted.viewOf().location.openThread).toBe(ThreadId.make("errand-one"));
  });

  it("shows the quest itself when an Inbox row named it, whatever errand the view kept", async () => {
    const { mounted } = await mountViews(() =>
      saveOutpostView(outpostPlace, viewWithErrand({ "quest-one": "errand-two" })),
    );
    await mounted.perform((view) =>
      view.dispatch({ id: MissionId.make("quest-one"), origin: "chronicle", type: "quest" }),
    );
    expect(mounted.viewOf().location.openThread).toBeNull();
  });

  it("reopens the errand of a quest reached from an Inbox row's quest, which the row did not name", async () => {
    const { mounted } = await mountViews(() =>
      saveOutpostView(outpostPlace, viewWithErrand({ "quest-one": "errand-two" })),
    );
    await mounted.perform((view) =>
      view.dispatch({ id: MissionId.make("quest-borders"), origin: "chronicle", type: "quest" }),
    );
    await mounted.perform((view) =>
      view.dispatch({
        id: MissionId.make("quest-one"),
        origin: keptOriginOf(view.location.questReturn),
        type: "quest",
      }),
    );
    expect(mounted.viewOf().location.openThread).toBe(ThreadId.make("errand-two"));
    expect(mounted.viewOf().location.questReturn).toBe("inbox");
  });

  it("opens on the quest itself when the view's errand is one the quest no longer lists, and drops it", async () => {
    const { mounted, openQuest, savedViewOf } = await mountViews(() =>
      saveOutpostView(outpostPlace, viewWithErrand({ "quest-one": "errand-gone" })),
    );
    await openQuest("quest-one", null);
    expect(mounted.viewOf().location.openThread).toBeNull();
    expect(savedViewOf(outpostPlace).errandByQuest).toEqual({});
  });

  it("opens on the quest itself when the view's errand is archived", async () => {
    const { mounted, openQuest, savedViewOf } = await mountViews(() =>
      saveOutpostView(outpostPlace, viewWithErrand({ "quest-one": "errand-old" })),
    );
    await openQuest("quest-one", null);
    expect(mounted.viewOf().location.openThread).toBeNull();
    expect(savedViewOf(outpostPlace).errandByQuest).toEqual({});
  });

  it("leaves the rest of the Outpost's view as the wide window saved it", async () => {
    const saved = viewWithErrand({});
    const { openQuest, savedViewOf } = await mountViews(() => saveOutpostView(outpostPlace, saved));
    await openQuest("quest-one", "errand-two");
    const view = savedViewOf(outpostPlace);
    expect(view.errandByQuest).toEqual({ "quest-one": "errand-two" });
    expect(view.channelTab).toBe(saved.channelTab);
    expect(view.foldedColumns).toEqual(saved.foldedColumns);
    expect(view.questId).toBe(saved.questId);
  });
});

describe("keeping the errand the phone shows", () => {
  it("records the errand on show for its quest, in the Outpost the listing names", async () => {
    const { openQuest, savedViewOf } = await mountViews();
    await openQuest("quest-one", null);
    await openQuest("quest-one", "errand-two");
    expect(savedViewOf(outpostPlace).errandByQuest).toEqual({ "quest-one": "errand-two" });
  });

  it("records the errands of the Borderlands' quests in the Borderlands' view", async () => {
    const { openQuest, savedViewOf } = await mountViews();
    await openQuest("quest-borders", "errand-three");
    expect(savedViewOf(borderlandsPlace).errandByQuest).toEqual({ "quest-borders": "errand-three" });
  });

  it("has the quest itself remove the entry, so the next opening opens on the quest", async () => {
    const { openQuest, savedViewOf } = await mountViews();
    await openQuest("quest-one", "errand-two");
    await openQuest("quest-one", null);
    expect(savedViewOf(outpostPlace).errandByQuest).toEqual({});
  });

  it("brings the errand back when the quest is left and reopened", async () => {
    const { mounted, openQuest } = await mountViews();
    await openQuest("quest-one", "errand-two");
    await mounted.perform((view) => view.dispatch({ type: "backFromQuest" }));
    await openQuest("quest-one", null);
    expect(mounted.viewOf().location.openThread).toBe(ThreadId.make("errand-two"));
  });
});

describe("the quests the host opened lately", () => {
  it("lists each quest the phone opens, the newest first", async () => {
    const { openQuest } = await mountViews();
    await openQuest("quest-one", null);
    await openQuest("quest-borders", null);
    expect(listRecentQuestIds("studio")).toEqual(["quest-borders", "quest-one"]);
  });

  it("moves a reopened quest to the front without repeating it", async () => {
    const { openQuest } = await mountViews();
    await openQuest("quest-one", null);
    await openQuest("quest-borders", null);
    await openQuest("quest-one", "errand-one");
    expect(listRecentQuestIds("studio")).toEqual(["quest-one", "quest-borders"]);
  });

  it("shares the list with the Outpost views in the device's one record", async () => {
    const { openQuest } = await mountViews();
    await openQuest("quest-one", "errand-two");
    const stored = JSON.parse(globalThis.localStorage.getItem(outpostViewsStorageKey) ?? "{}");
    expect(stored.recent).toEqual([{ hostKey: "studio", questIds: ["quest-one"] }]);
    expect(stored.views).toHaveLength(1);
  });
});
