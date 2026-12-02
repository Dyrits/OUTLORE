import { describe, expect, it } from "vitest";
import { isQuickOpenRowTarget, quickOpenKeyActionOf } from "../../src/shell/quickOpen/quickOpenKeys";

const enter = { ctrlKey: false, isComposing: false, key: "Enter", metaKey: false };

describe("reading a key pressed in Quick open", () => {
  it("leaves an Enter the input method reports as key code 229 to the input method", () => {
    expect(quickOpenKeyActionOf({ ...enter, keyCode: 229 }, true)).toBeNull();
  });

  it("opens the highlighted entry for an ordinary Enter", () => {
    expect(quickOpenKeyActionOf({ ...enter, keyCode: 13 }, true)).toBe("open");
  });
});

describe("telling whether keyboard navigation starts on a result row", () => {
  const row = {};
  const list = { contains: (node: unknown) => node === row || node === list };

  it("recognises a control inside the result list", () => {
    expect(isQuickOpenRowTarget(row, list)).toBe(true);
  });

  it("leaves the search input and other controls outside the list alone", () => {
    expect(isQuickOpenRowTarget({}, list)).toBe(false);
    expect(isQuickOpenRowTarget(list, list)).toBe(false);
    expect(isQuickOpenRowTarget(row, null)).toBe(false);
  });
});
