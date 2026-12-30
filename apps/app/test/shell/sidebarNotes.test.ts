import { describe, expect, it } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import { shortAgoOf } from "../../src/foundation/formatting";
import { sidebarPageOf } from "../../src/shell/placeCatalog";
import { questNoteOf } from "../../src/shell/realmSidebar/treeRowRules";
import { withSidebarClosed } from "../../src/shell/sidebar";

const minute = 60_000;
const day = 24 * 60 * minute;

describe("the short note at the end of a sidebar row", () => {
  it.each([
    [0, "now"],
    [minute, "1m"],
    [59 * minute, "59m"],
    [60 * minute, "1h"],
    [day, "1d"],
    [13 * day, "1w"],
    [60 * day, "2mo"],
  ])("writes %i milliseconds ago as %s", (since, written) => {
    expect(shortAgoOf(100 * day - since, 100 * day)).toBe(written);
  });

  it("says a quest waits on the owner instead of when it last moved", () => {
    expect(questNoteOf("Attention", 0, day)).toBe("needs you");
    expect(questNoteOf("Underway", 0, day)).toBe("1d");
  });
});

describe("the sidebar row that stands for a place", () => {
  it("names the four pages with a row and nothing else", () => {
    expect((["Archived", "Inbox", "Lore", "Reserves"] as const).map(sidebarPageOf)).toEqual([
      "Archived",
      "Inbox",
      "Lore",
      "Reserves",
    ]);
    expect(sidebarPageOf("Channel")).toBeNull();
    expect(sidebarPageOf("Settings")).toBeNull();
  });
});

describe("the floating sidebar", () => {
  it("puts itself away before opening any of its pages", () => {
    const seen: Array<string> = [];
    const opening = (name: string) => () => seen.push(name);
    const props = withSidebarClosed(
      {
        client: {} as ServiceClient,
        isWorkshopOpen: false,
        onOpenArchive: opening("archive"),
        onOpenChannel: opening("channel"),
        onOpenCompanions: opening("companions"),
        onOpenInbox: opening("inbox"),
        onOpenLore: opening("lore"),
        onOpenMission: opening("mission"),
        onOpenQuickOpen: opening("search"),
        onOpenReserves: opening("reserves"),
        onOpenThread: opening("thread"),
        onWorkshop: opening("workshop"),
        openMission: null,
        openThread: null,
      },
      opening("closed"),
    );
    props.onOpenReserves();
    props.onOpenLore();
    expect(seen).toEqual(["closed", "reserves", "closed", "lore"]);
  });
});
