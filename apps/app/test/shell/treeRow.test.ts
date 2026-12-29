import { createElement } from "react";
import { Text } from "react-native";
import { describe, expect, it } from "vitest";
import { TreeRow } from "../../src/shell/realmSidebar/treeRow";
import { foldLabelOf, foldMarkOf, treeMetricsOf } from "../../src/shell/realmSidebar/treeRowRules";
import { buttonLabelsOf, markupOf, nestedButtonCountOf } from "../fixtures/renderedButtons";

const noop = () => {};
const menu = { isOpen: false, label: "Roadmap actions", onToggle: noop };

describe("drawing a row of the sidebar's tree", () => {
  const drawRow = (props: Partial<Parameters<typeof TreeRow>[0]>) =>
    markupOf(createElement(TreeRow, { density: "quest", label: "Roadmap", onPress: noop, title: "Roadmap", ...props }));

  it("draws its own button, its fold and its menu as buttons beside each other, in reading order", () => {
    const markup = drawRow({ fold: { isOpen: false, name: "Roadmap", onToggle: noop }, menu });
    expect(buttonLabelsOf(markup)).toEqual(["Expand Roadmap", "Roadmap", "Roadmap actions"]);
    expect(nestedButtonCountOf(markup)).toBe(0);
  });

  it("is a single button when it has no fold place and no menu", () => {
    const markup = drawRow({ density: "errand" });
    expect(buttonLabelsOf(markup)).toEqual(["Roadmap"]);
    expect(nestedButtonCountOf(markup)).toBe(0);
  });

  it("draws the chosen errand's title in the text color, which its fill keeps readable", () => {
    const colorOfTitle = (markup: string) =>
      /<div[^>]*style="[^"]*?(?<![-\w])color:([^;"]+)[^"]*"[^>]*>Roadmap</.exec(markup)?.[1];
    const quest = colorOfTitle(drawRow({}));
    expect(quest).toBeDefined();
    expect(colorOfTitle(drawRow({ density: "errand" }))).not.toBe(quest);
    expect(colorOfTitle(drawRow({ density: "errand", isSelected: true }))).toBe(quest);
  });

  it("keeps an empty place for a fold with nothing to fold, and offers no button there", () => {
    const empty = drawRow({ fold: { isOpen: false, name: "errands of Roadmap", onToggle: null } });
    const none = drawRow({ menu });
    expect(buttonLabelsOf(empty)).toEqual(["Roadmap"]);
    expect(empty).toContain("width:18px");
    expect(none).not.toContain("width:18px");
    expect(buttonLabelsOf(none)).toEqual(["Roadmap", "Roadmap actions"]);
  });

  it.each([
    [false, "Expand Roadmap"],
    [true, "Collapse Roadmap"],
  ])("names the fold for what pressing it does and tells the web its state (open: %s)", (isOpen, name) => {
    expect(drawRow({ fold: { isOpen, name: "Roadmap", onToggle: noop } })).toMatch(
      new RegExp(`<button\\b[^>]*aria-expanded="${isOpen}"[^>]*aria-label="${name}"`),
    );
  });

  it("tells the web whether the menu is open", () => {
    expect(drawRow({ menu: { ...menu, isOpen: true } })).toMatch(
      /<button\b[^>]*aria-expanded="true"[^>]*aria-label="Roadmap actions"/,
    );
  });

  it("draws the mark before the title and the trailing mark after it", () => {
    const markup = drawRow({
      mark: createElement(Text, null, "MARK"),
      menu,
      trailing: createElement(Text, null, "TRAIL"),
    });
    expect(markup.indexOf("MARK")).toBeLessThan(markup.indexOf("Roadmap</div>"));
    expect(markup.indexOf("Roadmap</div>")).toBeLessThan(markup.indexOf("TRAIL"));
  });
});

describe("the sizes of the tree's rows", () => {
  it("gives a heading a larger fold place than a quest", () => {
    expect(treeMetricsOf("heading").foldSize).toEqual({ height: 22, width: 20 });
    expect(treeMetricsOf("quest").foldSize).toEqual({ height: 20, width: 18 });
  });

  it("names a fold for its action and marks it by its state", () => {
    expect(foldLabelOf(false, "Borderlands")).toBe("Expand Borderlands");
    expect(foldLabelOf(true, "Borderlands")).toBe("Collapse Borderlands");
    expect(foldMarkOf(true)).toBe("▾");
    expect(foldMarkOf(false)).toBe("▸");
  });
});
