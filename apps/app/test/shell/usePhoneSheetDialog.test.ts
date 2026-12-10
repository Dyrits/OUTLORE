import { createElement, useLayoutEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { usePhoneSheetDialog } from "../../src/shell/usePhoneSheetDialog";
import { type FakeElement, type FocusPage, fakeFocusPage } from "../fixtures/focusPage";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];
const pages: FocusPage[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
  for (const page of pages.splice(0)) page.cleanup();
});

type Sheet = { readonly contains: (node: unknown) => boolean; readonly querySelectorAll: () => FakeElement[] };

// Draws nothing and hands the hook a stand-in sheet in place of the drawn one.
function Probe({ onClose, sheet }: { onClose: () => void; sheet: Sheet }) {
  const sheetRef = usePhoneSheetDialog(onClose);
  useLayoutEffect(() => sheetRef(sheet));
  return null;
}

/** A sheet of three rows opened from a tab of the bar, beside a field behind the sheet. */
const openSheet = () => {
  const page = fakeFocusPage();
  pages.push(page);
  const tab = page.put("tab");
  const behind = page.put("behind");
  const rows = ["new", "alpha", "beta"].map((id) => page.put(id));
  const sheet: Sheet = { contains: (node) => rows.some((row) => row === node), querySelectorAll: () => rows };
  tab.focus();
  const closes: string[] = [];
  const root = createStandInRoot();
  roots.push(root);
  root.render(createElement(Probe, { onClose: () => closes.push("close"), sheet }));
  const close = () => {
    // The drawn sheet leaves the page, which drops the focus it held to the page itself.
    if (sheet.contains(page.document.activeElement)) page.document.activeElement = page.document.body;
    root.unmount();
    roots.pop();
  };
  const focused = () => page.document.activeElement;
  return { behind, close, closes, focused, page, rows, tab };
};

describe("the phone's sheet as a dialog on the web", () => {
  it("takes the focus to its first row as it opens", () => {
    const { focused, rows } = openSheet();
    expect(focused()).toBe(rows[0]);
  });

  it("keeps Tab and Shift+Tab inside, wrapping at its ends", () => {
    const { focused, page, rows } = openSheet();
    expect(page.pressShifted("Tab").defaultPrevented).toBe(true);
    expect(focused()).toBe(rows[2]);
    expect(page.press("Tab").defaultPrevented).toBe(true);
    expect(focused()).toBe(rows[0]);
    // Between two rows the browser moves the focus itself.
    expect(page.press("Tab").defaultPrevented).toBe(false);
  });

  it("brings Tab back inside from the page itself, and leaves focus taken elsewhere to move on", () => {
    const { behind, focused, page, rows } = openSheet();
    page.document.activeElement = page.document.body;
    page.press("Tab");
    expect(focused()).toBe(rows[0]);
    behind.focus();
    expect(page.press("Tab").defaultPrevented).toBe(false);
    expect(focused()).toBe(behind);
  });

  it("asks to close on Escape", () => {
    const { closes, page } = openSheet();
    page.pressEscape();
    expect(closes).toEqual(["close"]);
  });

  it("gives the focus back to what opened it as it closes", () => {
    const { close, focused, page, tab } = openSheet();
    close();
    expect(focused()).toBe(tab);
    expect(page.listenerCount()).toBe(0);
  });

  it("leaves focus that moved elsewhere where it is as it closes", () => {
    const { behind, close, focused } = openSheet();
    behind.focus();
    close();
    expect(focused()).toBe(behind);
  });
});
