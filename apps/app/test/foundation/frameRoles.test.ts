import { describe, expect, it } from "vitest";
import { frameRolesOf } from "../../src/foundation/frameRoles";
import type { IslandFrame } from "../../src/foundation/islands";
import { palettes } from "../../src/foundation/palettes";

const colors = palettes.one.light;
const island = {
  backgroundColor: "#fafafa",
  borderColor: "#cccccc",
  borderRadius: 14,
  borderWidth: 1,
  boxShadow: "0 1px 2px #000",
  overflow: "hidden",
} as const;
const islandFrame: IslandFrame = {
  background: "#0a0a0a",
  base: "#101010",
  canvas: "#111111",
  gap: 10,
  gapOf: (neighbours) => ({
    backgroundAttachment: "fixed",
    backgroundColor: `#${neighbours}`,
    backgroundImage: "none",
  }),
  glow: "rgba(0, 0, 255, 0.1)",
  island,
};

const flat = frameRolesOf(null, colors);
const islands = frameRolesOf(islandFrame, colors);

describe("the frame's roles in the flat layout", () => {
  it("has no gap, canvas or island", () => {
    expect([flat.gap, flat.base, flat.glow, flat.island]).toEqual([0, null, null, {}]);
  });

  it("draws a column as a bordered pane, and the equal widths control above the columns", () => {
    expect(flat.columnSurface).toMatchObject({ borderColor: colors.edge, borderWidth: 1, overflow: "hidden" });
    expect(flat.equalWidthsAt).toBe("column");
  });

  it("divides the content from a rail on its left and from nothing else", () => {
    expect(flat.panelOf({ hasLeftRail: true, isPaneRow: false })).toEqual({
      borderColor: colors.edge,
      borderLeftWidth: 1,
    });
    expect(flat.panelOf({ hasLeftRail: false, isPaneRow: true })).toEqual({});
  });

  it("raises an open overlay and leaves a closed one flat", () => {
    expect(flat.overlayOf({ isOpen: true, side: "left" })).toHaveProperty("boxShadow");
    expect(flat.overlayOf({ isOpen: false, side: "left" })).toEqual({});
  });

  it("gives a notch the sidebar's color whatever stands beside it, and a pressed one the active color", () => {
    expect(flat.notchFill(1)).toEqual({ backgroundColor: colors.sidebar });
    expect(flat.notchFill(2)).toEqual(flat.notchFill(1));
    expect(flat.notchPressed).toEqual({ backgroundColor: colors.controlActive });
  });
});

describe("the frame's roles in the Islands layout", () => {
  it("carries the gap and the canvas of the frame", () => {
    expect([islands.gap, islands.base, islands.glow, islands.island]).toEqual([
      10,
      "#101010",
      "rgba(0, 0, 255, 0.1)",
      island,
    ]);
  });

  it("draws a column as an island, and the equal widths control in the top bar", () => {
    expect(islands.columnSurface).toBe(island);
    expect(islands.equalWidthsAt).toBe("topBar");
  });

  it("keeps the room for the islands by the gap on every side but the top", () => {
    expect(islands.body).toEqual({ gap: 10, paddingBottom: 10, paddingHorizontal: 10 });
    expect(islands.frame).toMatchObject({ gap: 10, overflow: "visible" });
  });

  it("makes the content an island, or nothing where the panes are the islands", () => {
    expect(islands.panelOf({ hasLeftRail: true, isPaneRow: false })).toBe(island);
    expect(islands.panelOf({ hasLeftRail: true, isPaneRow: true })).toEqual({
      backgroundColor: "transparent",
      overflow: "visible",
    });
  });

  it("stands the overlay off the window's edge on its own side only", () => {
    expect(islands.overlayOf({ isOpen: true, side: "left" })).toMatchObject({ bottom: 10, left: 10 });
    expect(islands.overlayOf({ isOpen: true, side: "left" })).not.toHaveProperty("right");
    expect(islands.overlayOf({ isOpen: false, side: "right" })).toMatchObject({ bottom: 10, right: 10 });
    expect(islands.overlayOf({ isOpen: false, side: "right" })).not.toHaveProperty("left");
  });

  it("gives a notch the canvas as it shows beside that many islands, and dims a pressed one", () => {
    expect(islands.notchFill(2)).toMatchObject({ backgroundColor: "#2" });
    expect(islands.notchPressed).toEqual({ opacity: 0.7 });
  });

  it("uses a color the canvas does not hide for an active top bar icon", () => {
    expect(islands.topIconActive).toEqual({ backgroundColor: colors.controlActive });
    expect(flat.topIconActive).toEqual({ backgroundColor: colors.ground });
  });
});
