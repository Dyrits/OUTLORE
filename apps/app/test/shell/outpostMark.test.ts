import { describe, expect, it } from "vitest";
import { outpostMarkOf } from "../../src/foundation/outpostMark";

describe("an outpost's mark", () => {
  it("shows Failed before Attention, and both before Underway", () => {
    expect(outpostMarkOf(["Underway", "Attention", "Failed"])).toBe("Failed");
    expect(outpostMarkOf(["Underway", "Attention"])).toBe("Attention");
  });

  it("shows Underway when a quest is and none needs the owner", () => {
    expect(outpostMarkOf(["Resting", "Underway", "Stopped"])).toBe("Underway");
  });

  it("shows Resting when a quest rests and none has a higher priority", () => {
    expect(outpostMarkOf(["Resting", "Fresh"])).toBe("Resting");
  });

  it("shows Waiting above Resting and below Underway", () => {
    expect(outpostMarkOf(["Waiting", "Resting"])).toBe("Waiting");
    expect(outpostMarkOf(["Waiting", "Underway"])).toBe("Underway");
  });

  it("shows Fulfilled when all unarchived quests are fulfilled", () => {
    expect(outpostMarkOf(["Fulfilled", "Fulfilled", "Archived"])).toBe("Fulfilled");
    expect(outpostMarkOf(["Fulfilled", "Fresh"])).toBeNull();
    expect(outpostMarkOf(["Archived"])).toBeNull();
  });

  it("shows nothing for Fresh, Stopped or no quest", () => {
    expect(outpostMarkOf(["Fresh", "Stopped", "Fulfilled", "Archived"])).toBeNull();
    expect(outpostMarkOf([])).toBeNull();
  });
});
