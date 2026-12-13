import { describe, expect, it } from "vitest";
import { type SidebarChoices, sidebarInputOf, sidebarStanceOf } from "../../src/shell/columns/sidebarStance";

const rail = { isHidden: false, width: 400 };
const hidden = { ...rail, isHidden: true };
const chosen = { islandGap: 15, rail, side: "left" } as const;
const docked = { ...chosen, mode: "docked" } as const;
const pinned = { ...chosen, isPinned: true, mode: "overlay" } as const;
const floating = { ...chosen, isPinned: false, mode: "overlay" } as const;

describe("where the sidebar stands", () => {
  it("floats until it is pinned, and then takes its place in the frame", () => {
    expect(sidebarStanceOf({ ...floating, windowWidth: 1600 })).toMatchObject({
      frameSide: null,
      placement: "floating",
    });
    expect(sidebarStanceOf({ ...pinned, windowWidth: 1600 })).toMatchObject({ frameSide: "left", placement: "pinned" });
  });

  it("takes the side the owner chose only when pinned; a docked one stands at the left", () => {
    expect(sidebarStanceOf({ ...pinned, side: "right", windowWidth: 1600 }).frameSide).toBe("right");
    expect(sidebarStanceOf({ ...docked, side: "right", windowWidth: 1600 }).frameSide).toBe("left");
  });

  it("is docked in the docked mode, pinned or not, and takes no room while hidden", () => {
    expect(sidebarStanceOf({ ...docked, isPinned: false, windowWidth: 1600 }).placement).toBe("docked");
    expect(sidebarStanceOf({ ...docked, isPinned: true, windowWidth: 1600 }).placement).toBe("docked");
    expect(sidebarStanceOf({ ...docked, rail: hidden, windowWidth: 1600 })).toMatchObject({
      frameSide: null,
      placement: "docked",
    });
  });

  it("floats below 1400 px whatever the owner chose", () => {
    for (const choices of [docked, pinned, floating])
      expect(sidebarStanceOf({ ...choices, windowWidth: 1399 })).toMatchObject({
        frameSide: null,
        placement: "floating",
      });
  });

  it("takes the owner's width, capped so the columns keep theirs, and the gap yields before a column does", () => {
    expect(sidebarStanceOf({ ...docked, windowWidth: 1600 })).toMatchObject({ gap: 12, railWidth: 400 });
    expect(sidebarStanceOf({ ...docked, windowWidth: 1400 })).toMatchObject({ gap: 4, railWidth: 240 });
  });

  it("floats at the owner's width held within a quarter of the window, with the gap the owner chose", () => {
    expect(sidebarStanceOf({ ...docked, windowWidth: 1300 })).toMatchObject({ gap: 15, railWidth: 325 });
    expect(sidebarStanceOf({ ...docked, rail: hidden, windowWidth: 1600 })).toMatchObject({ gap: 15, railWidth: 400 });
    expect(sidebarStanceOf({ ...floating, islandGap: 0, windowWidth: 1600 })).toMatchObject({ gap: 0, railWidth: 400 });
  });
});

describe("what Command and B does to the sidebar", () => {
  const hotkeyOf = (mode: SidebarChoices["mode"], windowWidth: number) =>
    sidebarStanceOf({ ...chosen, mode, windowWidth }).hotkey;

  it("floats the sidebar below 1400 px, where it is tucked, whatever the mode", () => {
    expect(hotkeyOf("docked", 1399)).toBe("toggle-floating");
    expect(hotkeyOf("docked", 1170)).toBe("toggle-floating");
    expect(hotkeyOf("overlay", 1300)).toBe("toggle-floating");
  });

  it("hides or shows the docked rail from 1400 px", () => {
    expect(hotkeyOf("docked", 1400)).toBe("toggle-rail");
    expect(hotkeyOf("docked", 2000)).toBe("toggle-rail");
  });

  it("pins or unpins the overlay from 1400 px, as the top bar's button does", () => {
    expect(hotkeyOf("overlay", 1400)).toBe("toggle-pin");
  });
});

describe("what the column plan reads of the sidebar", () => {
  const inFrame = (choices: Omit<SidebarChoices, "windowWidth">) =>
    sidebarInputOf({ ...choices, windowWidth: 1600 }).isSidebarShownDocked;

  it("has it in the frame in the docked mode and never while hidden", () => {
    expect(inFrame({ mode: "docked", rail })).toBe(true);
    expect(inFrame({ mode: "docked", rail: hidden })).toBe(false);
  });

  it("has an overlay in the frame only once pinned", () => {
    expect(inFrame({ mode: "overlay", rail })).toBe(false);
    expect(inFrame({ isPinned: true, mode: "overlay", rail })).toBe(true);
  });
});
