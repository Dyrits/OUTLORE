import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PaneTabs } from "../../src/conversation/paneTabs";

// The tabs are drawn with react-native, which loads only on a device or in a browser; react-native-web renders the same
// tree to static markup, and the drawn shapes of the icons are counted here, not read.
vi.mock("react-native", async () => await import("react-native-web"));
vi.mock("react-native-svg", () => ({
  default: () => createElement("svg"),
  Path: () => createElement("path"),
}));

const names = ["Missives", "Errand", "Companions"] as const;
const noop = () => {};

const draw = (isTouch: boolean, selected: (typeof names)[number] = "Errand") =>
  renderToStaticMarkup(createElement(PaneTabs, { isTouch, names, onSelect: noop, selected }));

const tabsOf = (markup: string) => markup.match(/<[^>]*role="tab"[^>]*>/g) ?? [];

describe("rendering a pane's tabs", () => {
  it("draws one tab for each name, on a phone and off it", () => {
    expect(tabsOf(draw(true))).toHaveLength(3);
    expect(tabsOf(draw(false))).toHaveLength(3);
  });

  it("styles only the chosen tab as selected", () => {
    // The static markup carries no accessibility state, so the selected look is read as the one tab whose styling differs.
    for (const isTouch of [true, false]) {
      const [first, second, third] = tabsOf(draw(isTouch)).map((tab) => tab.replace(/aria-label="[^"]*"/, ""));
      expect(first).toBe(third);
      expect(second).not.toBe(first);
    }
  });

  it("labels each phone tab with its name, as the icon alone does not say it", () => {
    const tabs = tabsOf(draw(true));
    for (const [index, name] of names.entries()) expect(tabs[index]).toContain(`aria-label="${name}"`);
  });

  it("draws an icon in each phone tab and none beside the desktop's names", () => {
    expect(draw(true).match(/<svg/g)).toHaveLength(3);
    expect(draw(false)).not.toContain("<svg");
  });

  it("unfolds only the chosen phone tab's name", () => {
    // The name's box is clear while folded, and shown for the chosen tab; the static markup has no measured width.
    const count = (markup: string, opacity: 0 | 1) =>
      markup.match(new RegExp(`opacity:${opacity};width:0px`, "g"))?.length;
    for (const selected of names) {
      expect(count(draw(true, selected), 1)).toBe(1);
      expect(count(draw(true, selected), 0)).toBe(2);
    }
  });

  it("names the tab strip so a screen reader announces it", () => {
    expect(draw(true)).toContain('aria-label="Pane views"');
    expect(draw(false)).toContain('aria-label="Pane views"');
  });
});
