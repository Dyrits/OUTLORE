import { createElement, useLayoutEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useMenuKeys } from "../../src/ui/useMenuKeys";
import { type FocusPage, fakeFocusPage } from "../fixtures/focusPage";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];
const pages: FocusPage[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
  for (const page of pages.splice(0)) page.cleanup();
});

// Draws nothing and hands the hook the stand-in page's elements as the menu's entries.
function Probe({
  entries,
  takesFocus,
}: {
  entries: ReadonlyArray<{ readonly focus: () => void }>;
  takesFocus: boolean;
}) {
  const entryRef = useMenuKeys({ takesFocus });
  useLayoutEffect(() => {
    for (const [index, entry] of entries.entries()) entryRef(index)(entry);
  });
  return null;
}

const mountMenu = (takesFocus = true) => {
  const page = fakeFocusPage();
  pages.push(page);
  const entries = ["pin", "up", "down"].map((id) => page.put(id));
  const outside = page.put("outside");
  const root = createStandInRoot();
  roots.push(root);
  root.render(createElement(Probe, { entries, takesFocus }));
  const focused = () => page.document.activeElement;
  return { entries, focused, outside, page, root };
};

describe("moving through a menu from the keyboard", () => {
  it("gives the first entry the focus as the menu opens", () => {
    const { entries, focused } = mountMenu();
    expect(focused()).toBe(entries[0]);
  });

  it("leaves the first focus to the modal around it, and moves once an entry has it", () => {
    const { entries, focused, page } = mountMenu(false);
    expect(focused()).not.toBe(entries[0]);
    entries[0]?.focus();
    expect(page.press("ArrowDown").defaultPrevented).toBe(true);
    expect(focused()).toBe(entries[1]);
  });

  it("moves down and up through the entries, wrapping at both ends", () => {
    const { entries, focused, page } = mountMenu();
    const visited = ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowUp", "ArrowUp"].map((key) => {
      const typed = page.press(key);
      expect(typed.defaultPrevented).toBe(true);
      return entries.indexOf(focused() as (typeof entries)[number]);
    });
    expect(visited).toEqual([1, 2, 0, 2, 1]);
  });

  it("leaves another key, and arrows typed outside the menu, alone", () => {
    const { entries, focused, outside, page } = mountMenu();
    expect(page.press("Tab").defaultPrevented).toBe(false);
    expect(focused()).toBe(entries[0]);
    outside.focus();
    expect(page.press("ArrowDown").defaultPrevented).toBe(false);
    expect(focused()).toBe(outside);
  });

  it("stops listening once the menu closes", () => {
    const { page, root } = mountMenu();
    root.unmount();
    roots.pop();
    expect(page.listenerCount()).toBe(0);
  });
});
