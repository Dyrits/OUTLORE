import { ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { type Arrangement, leafOf, saveArrangement } from "../../src/shell/arrangement";
import { openPane, splitDown } from "../../src/shell/arrangement/arrangement";
import { createMemoryArrangementStorage } from "../../src/shell/arrangement/arrangementStore";
import { channelId } from "../../src/shell/arrangement/paneIds";
import { pinPaneMapOf, worstPaneStateOf } from "../../src/shell/realmSidebar/pinPaneMap";

const savedOf = (arrangement: Arrangement) =>
  saveArrangement("host", "quest", { arrangement, folded: [], recency: [] }, createMemoryArrangementStorage(), 1);

const size = { height: 18, width: 30 };

describe("mapping a Pin's panes", () => {
  it("draws one rectangle for each pane, in the shape the owner left", () => {
    const tree = splitDown(openPane(leafOf("top"), "top", "errand-a"), "errand-a", "errand-b");
    const map = pinPaneMapOf(savedOf(tree), size);
    expect(map?.map((slot) => [slot.paneId, slot.x, slot.y, slot.width, slot.height])).toEqual([
      ["top", 0, 0, 15, 18],
      ["errand-a", 15, 0, 15, 9],
      ["errand-b", 15, 9, 15, 9],
    ]);
  });

  it("leaves the Outpost's channel out, which is not one of the quest's panes", () => {
    const tree = openPane(openPane(leafOf(channelId), channelId, "top"), "top", "errand-a");
    expect(pinPaneMapOf(savedOf(tree), size)?.map((slot) => slot.paneId)).toEqual(["top", "errand-a"]);
  });

  it("gives a plain row for one pane, or where the device has no Arrangement", () => {
    expect(pinPaneMapOf(savedOf(openPane(leafOf(channelId), channelId, "top")), size)).toBeNull();
    expect(pinPaneMapOf(null, size)).toBeNull();
  });
});

describe("rolling a Pin's panes up to one state", () => {
  const threadOf = (id: string, state: "Attention" | "Fulfilled" | "Resting" | "Underway", shownState = state) => ({
    id: ThreadId.make(id),
    shownState,
    state,
  });
  const threads = [
    threadOf("top", "Resting", "Attention"),
    threadOf("errand-a", "Underway"),
    threadOf("errand-b", "Attention"),
    threadOf("errand-done", "Fulfilled"),
  ];

  it("takes the most urgent state among the panes, counting the quest's pane by its own thread", () => {
    expect(worstPaneStateOf(["top", "errand-a"], threads, "top", "Attention")).toBe("Resting");
    expect(worstPaneStateOf(["errand-a", "errand-b"], threads, "top", "Resting")).toBe("Attention");
  });

  it("says Fulfilled where every pane is done, and the quest's state while the threads are unread", () => {
    expect(worstPaneStateOf(["errand-done"], threads, "top", "Resting")).toBe("Fulfilled");
    expect(worstPaneStateOf(["errand-a"], null, "top", "Resting")).toBe("Resting");
  });
});
