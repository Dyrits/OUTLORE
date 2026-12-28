import { describe, expect, it } from "vitest";
import { sidebarModeOf, sidebarPinnedOf, sidebarSideOf } from "../../src/foundation/sidebarPreferenceRules";

describe("the sidebar's stored mode", () => {
  it("is the overlay when nothing is stored", () => {
    expect(sidebarModeOf(null)).toBe("overlay");
  });

  it("keeps a stored docked mode", () => {
    expect(sidebarModeOf("docked")).toBe("docked");
  });

  it("falls back to the overlay for a value it does not know", () => {
    expect(sidebarModeOf("floating")).toBe("overlay");
    expect(sidebarModeOf("toString")).toBe("overlay");
  });
});

describe("the sidebar's stored side", () => {
  it("is the left edge when nothing is stored", () => {
    expect(sidebarSideOf(null)).toBe("left");
  });

  it("keeps a stored right edge", () => {
    expect(sidebarSideOf("right")).toBe("right");
  });

  it("falls back to the left edge for a value it does not know", () => {
    expect(sidebarSideOf("top")).toBe("left");
  });
});

describe("the sidebar's stored pin", () => {
  it("is pinned on a window that stored neither a pin nor a mode", () => {
    expect(sidebarPinnedOf(null, null)).toBe(true);
  });

  it("is not pinned where only a mode was chosen", () => {
    expect(sidebarPinnedOf(null, "overlay")).toBe(false);
    expect(sidebarPinnedOf(null, "docked")).toBe(false);
  });

  it("keeps a stored pin, and reads an unknown value as not pinned", () => {
    expect(sidebarPinnedOf("true", "overlay")).toBe(true);
    expect(sidebarPinnedOf("false", null)).toBe(false);
    expect(sidebarPinnedOf("yes", null)).toBe(false);
  });
});
