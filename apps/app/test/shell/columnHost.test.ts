import { ThreadId, type ThreadState } from "@outlore/contracts";
import { act } from "react";
import { Dimensions } from "react-native";
import { describe, expect, it } from "vitest";
import type { ColumnHostProps } from "../../src/shell/columns";
import {
  errandNeedsOwnerOf,
  isSidebarDockedOf,
  missionNeedsOwnerOf,
  mountedColumnsOf,
  shownThreadIdsOf,
} from "../../src/shell/columns/columnHostRules";
import { columnPlanOf, shellSidebarOf } from "../../src/shell/columns/columnPlan";
import { closedColumn, initialColumnState } from "../../src/shell/columns/columnState";
import {
  busy,
  calm,
  channelRequests,
  connectHost,
  errandOne,
  errandTwo,
  hostElementOf,
  markupOf,
  prime,
  requestsOf,
  wideWindow,
} from "../fixtures/columnHostFixtures";
import { flush } from "../fixtures/fakeRealmHost";
import { createStandInPage, typeInto } from "../fixtures/standInPage";

// What the column host mounts and draws; the notches and folds are in columnHostNotches.test.ts, the last Outpost in
// columnHostMemory.test.ts, resizing and expanding in columnHostResizing.test.ts and the keyboard in columnHostKeyboard.test.ts.

describe("which columns mount and which conversations show", () => {
  const wide = { islandGap: 0, isSidebarShownDocked: false, sidebarWidth: 284, windowWidth: 1600 };
  const narrow = { ...wide, windowWidth: 900 };

  it("says the sidebar stands docked beside the columns only in the docked mode and never hidden", () => {
    expect(isSidebarDockedOf({ isRailHidden: false, mode: "docked" })).toBe(true);
    expect(isSidebarDockedOf({ isRailHidden: true, mode: "docked" })).toBe(false);
    // An unpinned overlay floats; a pinned overlay stands in-frame (when the window is wide enough).
    expect(isSidebarDockedOf({ isRailHidden: false, mode: "overlay" })).toBe(false);
    expect(isSidebarDockedOf({ isPinned: true, isRailHidden: false, mode: "overlay" })).toBe(true);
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

  it("keeps the text typed in the channel's and the quest's composers on one host through quest and errand switches", async () => {
    Dimensions.set({ window: wideWindow });
    const { client } = await connectHost();
    await prime(client, [...requestsOf(calm), ...requestsOf(busy)]);
    const page = createStandInPage();
    const settle = () =>
      act(async () => {
        await flush();
      });
    const draw = async (overrides: Partial<ColumnHostProps>) => {
      page.render(hostElementOf(client, overrides));
      await settle();
    };
    /** The message box of one column, as it stands after the last commit. */
    const composerOf = (kind: "channel" | "quest") =>
      page
        .byId(`column-${kind}`)
        ?.elements()
        .find((element) => element.tagName === "TEXTAREA");
    const textOf = (kind: "channel" | "quest") => composerOf(kind)?.value;

    await draw({ missionId: calm.id, openCount: 1 });
    const channelBox = composerOf("channel");
    const questBox = composerOf("quest");
    if (channelBox === undefined || questBox === undefined) throw new Error("A composer did not draw.");
    typeInto(channelBox, "words for the channel");
    typeInto(questBox, "words for the quest");

    await draw({ missionId: calm.id, openCount: 1, openThread: errandOne.id });
    await draw({ missionId: calm.id, openCount: 1, openThread: errandTwo.id });
    expect(textOf("quest")).toBe("words for the quest");
    expect(composerOf("quest")).toBe(questBox);

    await draw({ missionId: busy.id, openCount: 2 });
    expect(page.byId("column-quest")?.textContent).toContain("Quest busy");
    expect(textOf("channel")).toBe("words for the channel");
    expect(composerOf("channel")).toBe(channelBox);
    // The other quest has a message box of its own, and the first one's words return with it.
    expect(textOf("quest")).toBe("");
    await draw({ missionId: calm.id, openCount: 3 });
    expect(textOf("quest")).toBe("words for the quest");

    page.unmount();
    client.close();
  });
});
