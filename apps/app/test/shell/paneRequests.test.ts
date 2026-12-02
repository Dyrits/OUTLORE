import { describe, expect, it } from "vitest";
import { type PaneWatch, paneRequestAfter, sourcePaneOf } from "../../src/shell/paneRequests";

const watchOf = (partial: Partial<PaneWatch> = {}): PaneWatch => ({
  missionId: "mission",
  openCount: 1,
  openThread: null,
  splitThread: null,
  ...partial,
});

describe("asking the panes for what the owner opened", () => {
  it("leaves a quest as its Arrangement was left when no thread is asked for", () => {
    expect(paneRequestAfter(null, watchOf())).toBeNull();
    expect(paneRequestAfter(watchOf({ missionId: "other" }), watchOf({ openCount: 2 }))).toBeNull();
  });

  it("opens the thread a quest is entered on", () => {
    expect(paneRequestAfter(null, watchOf({ openThread: "errand" }))).toMatchObject({
      isSplit: false,
      kind: "thread",
      threadId: "errand",
    });
  });

  it("opens a thread chosen in the open quest", () => {
    expect(paneRequestAfter(watchOf(), watchOf({ openThread: "errand" }))).toMatchObject({ threadId: "errand" });
  });

  it("brings the quest's own pane back when the open quest is selected again", () => {
    expect(paneRequestAfter(watchOf(), watchOf({ openCount: 2 }))).toEqual({ kind: "quest" });
    expect(paneRequestAfter(watchOf({ openThread: "errand" }), watchOf({ openCount: 2 }))).toEqual({ kind: "quest" });
  });

  it("asks for nothing when nothing changed or a thread was only given up", () => {
    expect(paneRequestAfter(watchOf({ openThread: "errand" }), watchOf({ openThread: "errand" }))).toBeNull();
    expect(paneRequestAfter(watchOf({ openThread: "errand" }), watchOf())).toBeNull();
  });

  it("opens a thread asked into a new split, even one already named", () => {
    expect(
      paneRequestAfter(watchOf({ openThread: "errand" }), watchOf({ openThread: "errand", splitThread: "errand" })),
    ).toMatchObject({ isSplit: true, threadId: "errand" });
  });

  it("asks for nothing while no quest is open", () => {
    expect(paneRequestAfter(null, watchOf({ missionId: null, openThread: "errand" }))).toBeNull();
  });
});

describe("choosing the pane a new one opens from", () => {
  const panes = ["channel", "quest", "errand-a"];

  it("opens from the quest's pane, and from the pane in use for a new split", () => {
    expect(sourcePaneOf({ focused: "errand-a", isSplit: false, paneIds: panes, questPaneId: "quest" })).toBe("quest");
    expect(sourcePaneOf({ focused: "errand-a", isSplit: true, paneIds: panes, questPaneId: "quest" })).toBe("errand-a");
  });

  it("falls back to the pane in use, then to the last pane, when the quest's is closed", () => {
    expect(
      sourcePaneOf({ focused: "channel", isSplit: false, paneIds: ["channel", "errand-a"], questPaneId: "quest" }),
    ).toBe("channel");
    expect(
      sourcePaneOf({ focused: null, isSplit: false, paneIds: ["channel", "errand-a"], questPaneId: "quest" }),
    ).toBe("errand-a");
  });
});
