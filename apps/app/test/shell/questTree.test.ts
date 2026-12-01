import { type MissionSummary, ThreadSummary, type WorkspaceChoice } from "@outlore/contracts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { errandRowsOf } from "../../src/conversation/errandRoster";
import { agoOf, historyQuestsOf, recencyGroupsOf } from "../../src/shell/questRecency";
import {
  areActionsShown,
  folderCueOf,
  placementsOf,
  questListRowsOf,
  reorderedOutpostIds,
  toggledFold,
} from "../../src/shell/questTree";

const thread = (id: string, parentId: string | null, depth: number, isOpenedByAgent = false) =>
  Schema.decodeUnknownSync(ThreadSummary)({
    depth,
    harness: "claude",
    id,
    isAside: false,
    isOpenedByAgent,
    lastActivityAt: 0,
    lastExchange: { owner: null, reply: null },
    model: "default",
    openedAt: 0,
    parentId,
    shownState: "Resting",
    state: "Resting",
    title: id,
    waitingCount: 0,
  });

const tree = [
  thread("top", null, 0),
  thread("a", "top", 1),
  thread("a1", "a", 2),
  thread("a1x", "a1", 3),
  thread("b", "top", 1),
];
const none = new Set<string>();

describe("the errands a quest lists in the sidebar", () => {
  it("lists every level beneath the quest, in order, without the quest itself", () => {
    const rows = errandRowsOf(tree, { collapsed: none, shouldShowAgentThreads: true });
    expect(rows.map((row) => [row.thread.id, row.depth])).toEqual([
      ["a", 1],
      ["a1", 2],
      ["a1x", 3],
      ["b", 1],
    ]);
  });

  it("marks the rows that have errands beneath them", () => {
    const rows = errandRowsOf(tree, { collapsed: none, shouldShowAgentThreads: true });
    expect(rows.map((row) => row.hasChildren)).toEqual([true, true, false, false]);
  });

  it("hides what lies beneath a collapsed errand at any depth and shows the rest", () => {
    const rows = errandRowsOf(tree, { collapsed: new Set(["a"]), shouldShowAgentThreads: true });
    expect(rows.map((row) => row.thread.id)).toEqual(["a", "b"]);
    const inner = errandRowsOf(tree, { collapsed: new Set(["a1"]), shouldShowAgentThreads: true });
    expect(inner.map((row) => row.thread.id)).toEqual(["a", "a1", "b"]);
  });

  it("lists nothing for a quest with no errand", () => {
    expect(errandRowsOf([thread("top", null, 0)], { collapsed: none, shouldShowAgentThreads: true })).toEqual([]);
  });

  it("folds threads the agents opened into their opener when the setting says so", () => {
    const agents = [thread("top", null, 0), thread("x", "top", 1, true), thread("y", "top", 1)];
    const rows = errandRowsOf(agents, { collapsed: none, shouldShowAgentThreads: false });
    expect(rows.map((row) => row.thread.id)).toEqual(["y"]);
  });

  it("orders siblings under one visible parent by latest activity, whatever their displayed status", () => {
    const siblings = [
      thread("top", null, 0),
      { ...thread("resting", "top", 1), lastActivityAt: 5 },
      { ...thread("failed", "top", 1), lastActivityAt: 1, shownState: "Failed" as const, state: "Failed" as const },
      { ...thread("attention", "top", 1), lastActivityAt: 3, shownState: "Attention" as const },
    ];
    const rows = errandRowsOf(siblings, { collapsed: none, shouldShowAgentThreads: true });
    expect(rows.map((row) => row.thread.id)).toEqual(["resting", "attention", "failed"]);
  });
});

const quest = (id: string, workspaceId: string | null, lastActivityAt: number) =>
  ({ id, lastActivityAt, workspaceId }) as unknown as MissionSummary;
const outpost = (id: string, name: string, path: string | null = `/${name}`) =>
  ({ id, name, path }) as unknown as WorkspaceChoice;

describe("the placements of quests", () => {
  const placements = placementsOf(
    [quest("q1", "w2", 1), quest("q2", null, 5), quest("q3", "w2", 9), quest("q4", null, 2), quest("q5", "w3", 3)],
    [outpost("w2", "Zeta"), outpost("w1", "Alpha"), outpost("w3", "Middle", null)],
  );

  it("puts the quests of no outpost in the Borderlands, latest first", () => {
    expect(placements.borderlands.map((each) => each.id)).toEqual(["q2", "q4"]);
  });

  it("lists a Failed quest with older activity below a Resting quest with newer activity", () => {
    const ordered = placementsOf(
      [
        { ...quest("failed", null, 1), state: "Failed" as const },
        { ...quest("resting", null, 9), state: "Resting" as const },
      ],
      [],
    );
    expect(ordered.borderlands.map((each) => each.id)).toEqual(["resting", "failed"]);
  });

  it("lists outposts in the order the service gave, with their own quests latest first, and keeps an outpost with none", () => {
    expect(
      placements.outposts.map((each) => [each.workspace.name, each.quests.map((candidate) => candidate.id)]),
    ).toEqual([
      ["Zeta", ["q3", "q1"]],
      ["Alpha", []],
      ["Middle", ["q5"]],
    ]);
  });
});

describe("the folder cue beside an outpost's name", () => {
  it("shows for an outpost tied to a folder, naming the folder's full path", () => {
    expect(folderCueOf(outpost("w1", "App", "/Users/owner/Code/app"))).toBe("Tied to /Users/owner/Code/app");
  });

  it("does not show for an outpost tied to no folder", () => {
    expect(folderCueOf(outpost("w2", "Ideas", null))).toBeNull();
  });
});

describe("the quest list page's groups", () => {
  const now = new Date(2026, 10, 11, 15, 0).getTime();
  const at = (month: number, day: number, hour = 12) => new Date(2026, month, day, hour).getTime();

  it("groups quests latest first under Today, Yesterday, This week, and the months", () => {
    const groups = recencyGroupsOf(
      [
        quest("old", null, at(9, 3)),
        quest("today", null, at(10, 11, 9)),
        quest("week", null, at(10, 7)),
        quest("yesterday", null, at(10, 10)),
        quest("earlier", null, at(10, 1)),
        quest("also-old", null, at(9, 20)),
      ],
      now,
    );
    expect(groups.map((group) => [group.heading, group.quests.map((each) => each.id)])).toEqual([
      ["Today", ["today"]],
      ["Yesterday", ["yesterday"]],
      ["This week", ["week"]],
      ["November", ["earlier"]],
      ["October", ["also-old", "old"]],
    ]);
  });

  it("names the year of a month in another year", () => {
    const groups = recencyGroupsOf([quest("a", null, new Date(2025, 11, 5).getTime())], now);
    expect(groups.map((group) => group.heading)).toEqual(["December 2025"]);
  });

  it("says how long ago in the coarsest fitting unit", () => {
    const minute = 60000;
    expect(agoOf(now, now)).toBe("just now");
    expect(agoOf(now - 8 * minute, now)).toBe("8 minutes ago");
    expect(agoOf(now - 60 * minute, now)).toBe("1 hour ago");
    expect(agoOf(now - 3 * 24 * 60 * minute, now)).toBe("3 days ago");
    expect(agoOf(now - 14 * 24 * 60 * minute, now)).toBe("2 weeks ago");
  });
});

describe("the quests the History tab lists", () => {
  const active = [quest("a", "r1", 1), quest("b", "r2", 2)];
  const archived = [quest("c", "r1", 3), quest("d", null, 4)];

  it("leaves archived quests out until they are shown", () => {
    expect(historyQuestsOf(active, archived, "r1" as never, false).map((each) => each.id)).toEqual(["a"]);
  });

  it("adds the outpost's archived quests when shown, and none of another outpost's", () => {
    expect(historyQuestsOf(active, archived, "r1" as never, true).map((each) => each.id)).toEqual(["a", "c"]);
    expect(historyQuestsOf(active, archived, null, true).map((each) => each.id)).toEqual(["d"]);
  });
});

describe("folding the sidebar's sections", () => {
  it("folds Outposts on a press and unfolds it on the next, leaving Borderlands and The Keep as they were", () => {
    const folded = toggledFold(new Set(["Keep"]), "Outposts");
    expect([...folded].sort()).toEqual(["Keep", "Outposts"]);
    expect([...toggledFold(folded, "Outposts")]).toEqual(["Keep"]);
  });

  it("folds Borderlands and The Keep the same way", () => {
    const both = toggledFold(toggledFold(new Set(), "Borderlands"), "Keep");
    expect([...both].sort()).toEqual(["Borderlands", "Keep"]);
    expect([...toggledFold(both, "Borderlands")]).toEqual(["Keep"]);
  });
});

describe("the actions of a sidebar row", () => {
  it("show while the pointer is over the row or a keyboard focus is inside it", () => {
    expect(areActionsShown({ canHover: true, hasKeyboardFocusWithin: false, isHovered: true })).toBe(true);
    expect(areActionsShown({ canHover: true, hasKeyboardFocusWithin: true, isHovered: false })).toBe(true);
  });

  it("always show on a device that cannot hover, such as a phone", () => {
    expect(areActionsShown({ canHover: false, hasKeyboardFocusWithin: false, isHovered: false })).toBe(true);
  });

  it("stay hidden otherwise, including after a click left the focus inside the row", () => {
    expect(areActionsShown({ canHover: true, hasKeyboardFocusWithin: false, isHovered: false })).toBe(false);
  });
});

describe("the full quest list's rows", () => {
  const top = { id: "q1", threadCount: 5 } as unknown as MissionSummary;

  it("lists a quest, then its errands beneath it at every depth, indented by level", () => {
    const rows = questListRowsOf(top, tree, none);
    expect(rows.map((row) => [row.id, row.depth, row.hasChildren])).toEqual([
      ["q1", 0, true],
      ["a", 1, true],
      ["a1", 2, true],
      ["a1x", 3, false],
      ["b", 1, false],
    ]);
  });

  it("hides the errands of a collapsed quest, and what lies beneath a collapsed errand", () => {
    expect(questListRowsOf(top, tree, new Set(["q1"])).map((row) => row.id)).toEqual(["q1"]);
    expect(questListRowsOf(top, tree, new Set(["a"])).map((row) => row.id)).toEqual(["q1", "a", "b"]);
  });

  it("lists the quest alone while its tree is not read yet, or when it has no errand", () => {
    expect(questListRowsOf(top, null, none).map((row) => [row.id, row.hasChildren])).toEqual([["q1", true]]);
    const single = { id: "q2", threadCount: 1 } as unknown as MissionSummary;
    expect(questListRowsOf(single, [thread("top", null, 0)], none).map((row) => [row.id, row.hasChildren])).toEqual([
      ["q2", false],
    ]);
  });
});

describe("putting a dragged outpost in another place", () => {
  const outposts = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "x" }, { id: "y" }];
  it("lands before or after the outpost it is dropped on", () => {
    expect(reorderedOutpostIds(outposts, "a", "c", "before")).toEqual(["b", "a", "c", "x", "y"]);
    expect(reorderedOutpostIds(outposts, "a", "c", "after")).toEqual(["b", "c", "a", "x", "y"]);
    expect(reorderedOutpostIds(outposts, "c", "a", "before")).toEqual(["c", "a", "b", "x", "y"]);
    expect(reorderedOutpostIds(outposts, "y", "x", "before")).toEqual(["a", "b", "c", "y", "x"]);
    expect(reorderedOutpostIds(outposts, "a", "y", "after")).toEqual(["b", "c", "x", "y", "a"]);
  });
  it("does nothing when dropped on itself, on an unknown outpost, or where it already stands", () => {
    expect(reorderedOutpostIds(outposts, "a", "a", "before")).toBeNull();
    expect(reorderedOutpostIds(outposts, "a", "nope", "after")).toBeNull();
    expect(reorderedOutpostIds(outposts, "b", "a", "after")).toBeNull();
    expect(reorderedOutpostIds(outposts, "a", "b", "before")).toBeNull();
  });
});
