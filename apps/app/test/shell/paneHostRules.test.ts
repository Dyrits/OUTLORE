import { MissionSummary, RitualCard, ThreadId, WorkspaceId } from "@outlore/contracts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { type Arrangement, leafOf, type OpenResult } from "../../src/shell/arrangement";
import { openPane, splitDown } from "../../src/shell/arrangement/arrangement";
import { channelId, starterId } from "../../src/shell/arrangement/paneIds";
import {
  childControlsOf,
  dropEdgeOf,
  droppedConversationOf,
  listedPaneIdsOf,
  type PaneThreadSummary,
  paneKindOf,
  paneMenuItemsOf,
  paneNotchOf,
  paneTitleOf,
  type QuestPanesInfo,
  replacedNoticeOf,
  shownThreadIdsOf,
} from "../../src/shell/paneHostRules";

const usage = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };

const ritual = Schema.decodeUnknownSync(RitualCard)({
  id: "ritual",
  isOn: true,
  lastRunAt: null,
  lastRunState: null,
  nextRunAt: 1000,
  originMissionId: null,
  schedule: { _tag: "Daily", time: "07:00" },
});

const mission = (partial: Partial<MissionSummary>): MissionSummary => ({
  ...Schema.decodeUnknownSync(MissionSummary)({
    budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
    consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: usage, turns: 0, unpricedTurns: 0 },
    harness: "claude",
    id: "mission",
    isEmpty: false,
    isTitleByUser: false,
    lastActivityAt: 0,
    lastExchange: { owner: null, reply: null },
    model: "default",
    prompt: null,
    ritual: null,
    runningCount: 0,
    state: "Underway",
    threadCount: 1,
    title: "Quest",
    topThreadId: "quest-thread",
    usage,
    workspaceId: "outpost",
    workspaceName: "Outpost",
  }),
  ...partial,
});

const thread = (id: string, partial: Partial<PaneThreadSummary> = {}): PaneThreadSummary => ({
  id: ThreadId.make(id),
  isArchived: false,
  parentId: null,
  shownState: "Resting",
  title: "Errand",
  ...partial,
});

const errandOf = (id: string, partial: Partial<PaneThreadSummary> = {}) =>
  thread(id, { parentId: ThreadId.make("quest-thread"), ...partial });

const infoOf = (partial: Partial<QuestPanesInfo> = {}): QuestPanesInfo => ({
  channel: { id: "outpost", name: "Outpost" },
  mission: mission({}),
  missions: [mission({ state: "Attention" })],
  threads: [errandOf("errand-a", { shownState: "Waiting", title: "Errand A" })],
  topThreadId: "quest-thread",
  ...partial,
});

describe("naming a pane by what it holds", () => {
  it("tells the channel, the starter, the quest and an errand apart", () => {
    expect(paneKindOf(channelId, "quest-thread")).toBe("channel");
    expect(paneKindOf(starterId, "quest-thread")).toBe("starter");
    expect(paneKindOf("quest-thread", "quest-thread")).toBe("quest");
    expect(paneKindOf("errand-a", "quest-thread")).toBe("errand");
  });

  it("titles the channel by its name, the quest and an errand by their titles, and the starter as New errand", () => {
    const info = infoOf();
    expect(paneTitleOf(channelId, info)).toBe("Outpost");
    expect(paneTitleOf(starterId, info)).toBe("New errand");
    expect(paneTitleOf("quest-thread", info)).toBe("Quest");
    expect(paneTitleOf("errand-a", info)).toBe("Errand A");
  });
});

describe("marking a folded pane's notch", () => {
  it("marks the channel by its quests and an errand by its own state", () => {
    const info = infoOf();
    expect(paneNotchOf(channelId, info)).toMatchObject({ kind: "outpost", state: "Attention" });
    expect(paneNotchOf("errand-a", info)).toMatchObject({ kind: "errand", state: "Waiting", title: "Errand A" });
  });

  it("marks the Borderlands channel with its own kind and a ritual quest as a ritual", () => {
    expect(paneNotchOf(channelId, infoOf({ channel: { id: null, name: "Borderlands" } }))).toMatchObject({
      kind: "borderlands",
    });
    expect(paneNotchOf("quest-thread", infoOf({ mission: mission({ ritual, state: "Resting" }) }))).toMatchObject({
      kind: "ritual",
    });
  });
});

describe("offering the pane menu's items", () => {
  const offered = (partial: Partial<Parameters<typeof paneMenuItemsOf>[0]>) =>
    paneMenuItemsOf({
      canSplitDown: true,
      canSplitRight: true,
      hasClosedPanes: true,
      movableEdges: [],
      paneKind: "quest",
      ...partial,
    }).map((item) => item.action);

  it("offers a move for each side the pane can move toward, on every kind of pane", () => {
    expect(offered({ movableEdges: ["left", "bottom"] })).toEqual([
      "split-right",
      "split-down",
      "move-left",
      "move-down",
      "reopen-closed",
      "close",
    ]);
    expect(offered({ movableEdges: ["right", "top"], paneKind: "channel" })).toEqual([
      "move-right",
      "move-up",
      "close",
    ]);
  });

  // Quests are not pinned (realm-workspaces): the pane menu of a quest or an errand offers no Pin.
  it("offers the splits, the reopened pane and Close, in order, and never a Pin", () => {
    expect(offered({})).toEqual(["split-right", "split-down", "reopen-closed", "close"]);
  });

  it("leaves out each split the tree has no room for, and the reopened pane where the quest has closed none", () => {
    expect(offered({ canSplitRight: false, hasClosedPanes: false })).toEqual(["split-down", "close"]);
    expect(offered({ canSplitDown: false, canSplitRight: false, hasClosedPanes: false })).toEqual(["close"]);
  });

  it("offers only Close on the channel and the starter", () => {
    expect(offered({ paneKind: "channel" })).toEqual(["close"]);
    expect(offered({ paneKind: "starter" })).toEqual(["close"]);
  });
});

describe("listing the panes a quest allows", () => {
  const threads = [thread("quest-thread"), errandOf("errand-a"), errandOf("errand-old", { isArchived: true })];

  it("keeps the quest, its errands, the channel and the starter, and drops archived errands", () => {
    expect(listedPaneIdsOf(threads, "quest-thread", null)).toEqual([channelId, starterId, "quest-thread", "errand-a"]);
  });

  it("allows an archived errand the owner has open", () => {
    expect(listedPaneIdsOf(threads, "quest-thread", "errand-old")).toContain("errand-old");
  });

  it("never allows a thread the list lacks", () => {
    expect(listedPaneIdsOf(threads, "quest-thread", "errand-deleted")).not.toContain("errand-deleted");
  });
});

describe("offering the children of the pane at the end of the row", () => {
  const actions = { openList: () => {}, startErrand: () => {}, startQuest: () => {} };

  it("keeps Rituals and other outposts out of the Quests notch status", () => {
    const info = infoOf({
      channel: { id: null, name: "Borderlands" },
      missions: [
        mission({ ritual, state: "Failed", workspaceId: null }),
        mission({ state: "Attention", workspaceId: WorkspaceId.make("other") }),
        mission({ state: "Resting", workspaceId: null }),
      ],
    });
    expect(childControlsOf("channel", { ...info, isRitual: false }, actions)).toMatchObject([
      { isNew: true, kind: "quest", title: "New quest" },
      { kind: "list", state: "Resting", title: "Quests" },
    ]);
  });

  it("offers a new errand and the errand list on the quest, with the most urgent active errand", () => {
    const info = infoOf({
      threads: [
        thread("quest-thread", { shownState: "Failed" }),
        errandOf("errand-a"),
        errandOf("errand-b", { isArchived: true, shownState: "Attention" }),
      ],
    });
    expect(childControlsOf("quest", { ...info, isRitual: false }, actions)).toMatchObject([
      { title: "New errand" },
      { state: "Resting", title: "Errands" },
    ]);
  });

  it("offers a Ritual its runs only, and an errand or a starter nothing", () => {
    expect(childControlsOf("quest", { ...infoOf(), isRitual: true }, actions).map((part) => part.title)).toEqual([
      "Errands",
    ]);
    expect(childControlsOf("errand", { ...infoOf(), isRitual: false }, actions)).toEqual([]);
    expect(childControlsOf("starter", { ...infoOf(), isRitual: false }, actions)).toEqual([]);
  });
});

describe("telling the owner about a replaced pane", () => {
  const resultOf = (partial: Partial<OpenResult>): OpenResult => ({
    placement: "replaced",
    replacedPaneId: "errand-old",
    tree: leafOf("errand-new"),
    ...partial,
  });

  it("names the opened pane and the least recently used one it replaced", () => {
    expect(replacedNoticeOf(resultOf({}), "errand-new", (paneId) => paneId)).toBe(
      "Opened errand-new in place of errand-old, the least recently used pane",
    );
  });

  it("says nothing when the pane opened into free space", () => {
    expect(
      replacedNoticeOf(resultOf({ placement: "right", replacedPaneId: null }), "errand-new", (paneId) => paneId),
    ).toBeNull();
  });
});

describe("dropping a pane on an edge", () => {
  it("picks the edge the point stands nearest", () => {
    const rect = { height: 200, width: 400 };
    expect(dropEdgeOf(10, 100, rect)).toBe("left");
    expect(dropEdgeOf(390, 100, rect)).toBe("right");
    expect(dropEdgeOf(200, 5, rect)).toBe("top");
    expect(dropEdgeOf(200, 195, rect)).toBe("bottom");
  });

  it("falls back to the left edge at the center of the pane", () => {
    expect(dropEdgeOf(200, 100, { height: 200, width: 400 })).toBe("left");
  });
});

describe("the panes that hold a conversation", () => {
  it("lists the shown thread panes in tree order, leaving the channel and the starter out", () => {
    const slots = [{ paneId: channelId }, { paneId: "quest-thread" }, { paneId: "errand-a" }, { paneId: starterId }];
    expect(shownThreadIdsOf(slots, "quest-thread")).toEqual(["quest-thread", "errand-a"]);
  });
});

describe("dropping a conversation from a list on a pane's edge", () => {
  const stateOf = (tree: Arrangement) => tree;
  // A | B | C | D, with E under A: the layout is as wide as it may be, and A's column is as tall.
  const wide = stateOf(splitDown(openPane(openPane(openPane(leafOf("a"), "a", "b"), "b", "c"), "c", "d"), "a", "e"));
  const dropOf = (partial: Partial<Parameters<typeof droppedConversationOf>[0]>) =>
    droppedConversationOf({
      arrangement: openPane(leafOf("a"), "a", "b"),
      conversation: { missionId: "quest", threadId: "c" },
      edge: "right",
      openMissionId: "quest",
      targetPaneId: "b",
      ...partial,
    });

  it("places a conversation that is not a pane yet beside the edge it is dropped on", () => {
    expect(dropOf({})).toBe("place");
  });

  it("moves a conversation that is a pane already", () => {
    expect(dropOf({ conversation: { missionId: "quest", threadId: "a" }, edge: "right" })).toBe("place");
  });

  it("opens a new conversation by the usual rule when the edge has no room for it", () => {
    const full = splitDown(openPane(openPane(openPane(leafOf("a"), "a", "b"), "b", "c"), "c", "d"), "a", "e");
    const fuller = [
      ["b", "f"],
      ["c", "g"],
      ["d", "h"],
    ].reduce((tree, [source, pane]) => splitDown(tree, source ?? "", pane ?? ""), full);
    expect(
      dropOf({
        arrangement: fuller,
        conversation: { missionId: "quest", threadId: "z" },
        edge: "left",
        targetPaneId: "a",
      }),
    ).toBe("open-beside");
  });

  it("refuses to move a pane to an edge that would pass the rows allowed", () => {
    expect(
      dropOf({
        arrangement: wide,
        conversation: { missionId: "quest", threadId: "b" },
        edge: "top",
        targetPaneId: "e",
      }),
    ).toBe("no-room");
  });

  it("leaves a conversation of another quest alone, since its panes are not these", () => {
    expect(dropOf({ conversation: { missionId: "other", threadId: "x" } })).toBe("another-quest");
  });

  it("leaves a pane dropped on itself, and any drop before the panes are known", () => {
    expect(dropOf({ conversation: { missionId: "quest", threadId: "b" } })).toBe("ignore");
    expect(dropOf({ arrangement: null })).toBe("ignore");
  });
});
