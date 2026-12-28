import { ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  changesOf,
  isPanelShownOnArrival,
  minPaneWidth,
  needingErrandCountOf,
  needsOwner,
  panelViewOf,
  shownThreadOf,
  sideWidthOf,
  stageFrameOf,
  stageRoomOf,
} from "../../../src/shell/stage/stageRules";

// What the stage's panel shows, how wide it is, and whether the sidebar stands beside it (realm-workspaces, CHG-1088).

const top = ThreadId.make("top");
const errand = ThreadId.make("errand");
const open = { missionId: "quest", openThread: null, topThreadId: top };

describe("what the panel's Quests tab shows", () => {
  it("lists the quests until one is open, then shows it, or the errand of it that is open", () => {
    expect(panelViewOf({ ...open, missionId: null })).toBe("list");
    expect(panelViewOf(open)).toBe("quest");
    expect(panelViewOf({ ...open, openThread: top })).toBe("quest");
    expect(panelViewOf({ ...open, openThread: errand })).toBe("errand");
  });

  it("reads no errand until the quest's own thread is known", () => {
    expect(panelViewOf({ ...open, openThread: errand, topThreadId: null })).toBe("quest");
  });
});

describe("the panel's width", () => {
  it("opens at a share of the room, held between the least width and 760", () => {
    expect(sideWidthOf({ chosen: null, room: 1000 })).toBe(480);
    expect(sideWidthOf({ chosen: null, room: 1800 })).toBe(760);
    expect(sideWidthOf({ chosen: null, room: 760 })).toBe(minPaneWidth);
  });

  it("keeps the width the owner chose without squeezing either side", () => {
    expect(sideWidthOf({ chosen: 600, room: 1300 })).toBe(600);
    expect(sideWidthOf({ chosen: 200, room: 1300 })).toBe(minPaneWidth);
    expect(sideWidthOf({ chosen: 1200, room: 1300 })).toBe(1300 - minPaneWidth);
  });
});

describe("the panel as the stage appears", () => {
  const seen = { errandOpenCount: 0, openCount: 1 };
  const hidden = { isHidden: true, isQuestOpen: true, now: seen };

  it("stays as the owner left it where the stage only comes back", () => {
    expect(isPanelShownOnArrival({ ...hidden, before: seen })).toBe(false);
    expect(isPanelShownOnArrival({ ...hidden, before: seen, isHidden: false })).toBe(true);
  });

  it("shows a quest or an errand opened since, or one open as the first stage appears", () => {
    expect(isPanelShownOnArrival({ ...hidden, before: null })).toBe(true);
    expect(isPanelShownOnArrival({ ...hidden, before: seen, now: { ...seen, openCount: 2 } })).toBe(true);
    expect(isPanelShownOnArrival({ ...hidden, before: seen, now: { ...seen, errandOpenCount: 1 } })).toBe(true);
    expect(isPanelShownOnArrival({ ...hidden, before: null, isQuestOpen: false })).toBe(false);
  });
});

describe("the frame around the stage", () => {
  const chosen = { islandGap: 12, isSidebarShownDocked: true, sidebarWidth: 288 };

  it("docks a shown sidebar from 1100 px and leaves the two panes their least width", () => {
    const frame = stageFrameOf({ ...chosen, windowWidth: 1100 });
    expect(frame.isDocked).toBe(true);
    expect(stageRoomOf(frame, 1100, chosen.islandGap)).toBeGreaterThanOrEqual(2 * minPaneWidth);
    expect(stageFrameOf({ ...chosen, windowWidth: 1099 })).toMatchObject({ isDocked: false, sidebarWidth: 0 });
    expect(stageFrameOf({ ...chosen, isSidebarShownDocked: false, windowWidth: 1600 }).isDocked).toBe(false);
  });

  it("narrows a wide sidebar, and then the gap, before a pane", () => {
    const frame = stageFrameOf({ ...chosen, sidebarWidth: 600, windowWidth: 1100 });
    expect(frame.sidebarWidth).toBe(1100 - 2 * minPaneWidth - 3 * chosen.islandGap - 4);
    expect(frame.gap).toBe(4);
    expect(stageFrameOf({ ...chosen, islandGap: 0, windowWidth: 1600 }).gap).toBe(0);
  });

  it("counts the window's own gaps at the chosen width, so the widest gap still leaves both panes their room", () => {
    const frame = stageFrameOf({ ...chosen, islandGap: 20, windowWidth: 1100 });
    expect(frame.sidebarWidth + 3 * 20 + frame.gap + 2 * minPaneWidth).toBeLessThanOrEqual(1100);
    expect(stageRoomOf(frame, 1100, 20)).toBeGreaterThanOrEqual(2 * minPaneWidth);
  });
});

describe("what the window's requests change on the stage", () => {
  const before = { channelRequest: null, errandOpenCount: 0, openCount: 1 };

  it("opens the panel on a quest or an errand opened while a quest is open", () => {
    expect(changesOf(before, { ...before, openCount: 2 }, true).isOpening).toBe(true);
    expect(changesOf(before, { ...before, errandOpenCount: 1 }, true).isOpening).toBe(true);
  });

  it("opens nothing as a quest closes and its counts reset", () => {
    expect(changesOf(before, { ...before, openCount: 0 }, false).isOpening).toBe(false);
  });

  it("asks for the channel only on a new request", () => {
    const channelRequest = {};
    expect(changesOf(before, { ...before, channelRequest }, true).isChannelAsked).toBe(true);
    const asked = { ...before, channelRequest };
    expect(changesOf(asked, { ...asked, openCount: 2 }, true).isChannelAsked).toBe(false);
    expect(changesOf(asked, { ...asked, channelRequest: null }, true).isChannelAsked).toBe(false);
  });
});

describe("the thread read as in sight", () => {
  const threads = { openThread: errand, topThreadId: top };

  it("is the quest's own or the open errand's, as the panel shows", () => {
    expect(shownThreadOf({ ...threads, isConversationShown: true, view: "quest" })).toBe(top);
    expect(shownThreadOf({ ...threads, isConversationShown: true, view: "errand" })).toBe(errand);
  });

  it("is none on the list, under Details or with the panel hidden", () => {
    expect(shownThreadOf({ ...threads, isConversationShown: true, view: "list" })).toBeNull();
    expect(shownThreadOf({ ...threads, isConversationShown: false, view: "quest" })).toBeNull();
  });
});

describe("what waits on the owner", () => {
  it("is a quest or an errand that needs attention or failed", () => {
    expect(["Attention", "Failed", "Working", "Resting"].map(needsOwner)).toEqual([true, true, false, false]);
  });
});

describe("the errands counted on the Details tab", () => {
  const thread = (parentId: string | null, state: string, isArchived = false) => ({ isArchived, parentId, state });

  it("counts each errand by its own state, without the quest and the archived ones", () => {
    const threads = [
      thread(null, "Attention"),
      thread("top", "Waiting"),
      thread("errand", "Attention"),
      thread("top", "Failed"),
      thread("top", "Failed", true),
    ];
    expect(needingErrandCountOf(threads)).toBe(2);
  });
});
