import { describe, expect, it } from "vitest";
import { sidebarHotkeyOf } from "../../src/shell/sidebarHotkeyRules";

describe("what Command and B does to the sidebar", () => {
  it("floats the sidebar below 1400 px, where it is tucked, whatever the mode", () => {
    expect(sidebarHotkeyOf({ mode: "docked", windowWidth: 1399 })).toBe("toggle-floating");
    expect(sidebarHotkeyOf({ mode: "docked", windowWidth: 1170 })).toBe("toggle-floating");
    expect(sidebarHotkeyOf({ mode: "overlay", windowWidth: 1300 })).toBe("toggle-floating");
  });

  it("hides or shows the docked rail from 1400 px", () => {
    expect(sidebarHotkeyOf({ mode: "docked", windowWidth: 1400 })).toBe("toggle-rail");
    expect(sidebarHotkeyOf({ mode: "docked", windowWidth: 2000 })).toBe("toggle-rail");
  });

  it("pins or unpins the overlay from 1400 px, as the top bar's button does", () => {
    expect(sidebarHotkeyOf({ mode: "overlay", windowWidth: 1400 })).toBe("toggle-pin");
  });
});
