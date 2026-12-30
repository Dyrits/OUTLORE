import { describe, expect, it } from "vitest";
import { addedTabsOf, panelTabsOf, shownTabOf, tabAfterClose, tabsToAddOf } from "../../../src/shell/stage/panelTabs";

const channel = { isOutpost: true, isQuestOpen: false };
const quest = { isOutpost: true, isQuestOpen: true };
const borderlands = { isOutpost: false, isQuestOpen: false };

describe("the side panel's tabs", () => {
  it("starts with the quests alone, and adds Details while a quest is open", () => {
    expect(panelTabsOf([], channel)).toEqual(["Quests"]);
    expect(panelTabsOf([], quest)).toEqual(["Quests", "Details"]);
  });

  it("shows the added tabs in the order they were added, those with something to show", () => {
    const added = ["History", "Journal", "Outpost"] as const;
    expect(panelTabsOf(added, quest)).toEqual(["Quests", "Details", "History", "Journal", "Outpost"]);
    expect(panelTabsOf(added, channel)).toEqual(["Quests", "History", "Outpost"]);
    expect(panelTabsOf(added, borderlands)).toEqual(["Quests", "History"]);
  });

  it("offers what has something to show and is not added yet", () => {
    expect(tabsToAddOf([], channel)).toEqual(["Rituals", "History", "Outpost"]);
    expect(tabsToAddOf(["Rituals"], quest)).toEqual(["History", "Outpost", "Journal", "Lore"]);
    expect(tabsToAddOf([], borderlands)).toEqual(["Rituals", "History"]);
  });

  it("shows the quests where the chosen tab has nothing to show", () => {
    expect(shownTabOf("History", ["Quests", "History"])).toBe("History");
    expect(shownTabOf("Details", ["Quests", "History"])).toBe("Quests");
  });

  it("chooses the tab before the one closed", () => {
    expect(tabAfterClose(["Quests", "Rituals", "History"], "History")).toBe("Rituals");
    expect(tabAfterClose(["Quests", "Rituals"], "Rituals")).toBe("Quests");
  });

  it("reads the remembered tabs, dropping what it does not know and what is written twice", () => {
    expect(addedTabsOf(null)).toEqual([]);
    expect(addedTabsOf("")).toEqual([]);
    expect(addedTabsOf("History,Gone,Lore,History")).toEqual(["History", "Lore"]);
  });
});
