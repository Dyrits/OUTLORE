import { describe, expect, it } from "vitest";
import { contextMenuFrameOf, isContextMenuKey } from "../../src/ui/contextMenuRules";

describe("opening a context menu from the keyboard or pointer", () => {
  it("recognizes the ContextMenu key and Shift+F10, and ignores other keys", () => {
    expect(isContextMenuKey({ key: "ContextMenu", shiftKey: false })).toBe(true);
    expect(isContextMenuKey({ key: "F10", shiftKey: true })).toBe(true);
    expect(isContextMenuKey({ key: "F10", shiftKey: false })).toBe(false);
    expect(isContextMenuKey({ key: "Enter", shiftKey: false })).toBe(false);
  });

  it("anchors to the pointer when given non-zero coordinates", () => {
    const element = { height: 28, left: 16, top: 120, width: 200 };
    expect(contextMenuFrameOf({ x: 84, y: 132 }, element)).toEqual({ height: 0, width: 0, x: 84, y: 132 });
  });

  it("falls back to the element's bounds when a keyboard-triggered event reports (0, 0)", () => {
    const element = { height: 28, left: 16, top: 120, width: 200 };
    expect(contextMenuFrameOf({ x: 0, y: 0 }, element)).toEqual({ height: 28, width: 200, x: 16, y: 120 });
  });
});
