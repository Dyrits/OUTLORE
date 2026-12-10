import { createElement } from "react";
import { StyleSheet, Text, View } from "react-native";
import { describe, expect, it } from "vitest";
import { ListRow } from "../../src/ui/listRow";
import { buttonLabelsOf, markupOf, nestedButtonCountOf } from "../fixtures/renderedButtons";

const noop = () => {};
const title = createElement(Text, null, "Roadmap");
const archive = { children: createElement(Text, null, "x"), label: "Archive Roadmap", onPress: noop };

describe("drawing a row of a list", () => {
  const drawRow = (props: Partial<Parameters<typeof ListRow>[0]>) =>
    markupOf(createElement(ListRow, { label: "Roadmap", onPress: noop, ...props }, title));

  it("draws its own button, its fold and its action as buttons beside each other", () => {
    const markup = drawRow({ action: archive, fold: { isOpen: false, onToggle: noop } });
    expect(buttonLabelsOf(markup)).toEqual(["Roadmap", "Expand Roadmap", "Archive Roadmap"]);
    expect(nestedButtonCountOf(markup)).toBe(0);
  });

  it("lets presses through the layer of buttons to the row beneath", () => {
    const styles = StyleSheet.create({ layer: { pointerEvents: "box-none" } });
    const passingThrough = /r-pointerEvents-\w+/.exec(markupOf(createElement(View, { style: styles.layer })))?.[0];
    expect(drawRow({ action: archive })).toMatch(new RegExp(`<div class="[^"]*${passingThrough}[^"]*"[^>]*><button`));
  });

  it("indents the layer of buttons as it indents the row", () => {
    const markup = drawRow({ depth: 1, fold: { isOpen: true, onToggle: noop } });
    expect(markup.match(/padding-left:22px/g)).toHaveLength(2);
  });

  it("names the fold for what pressing it does and exposes its expanded state", () => {
    const collapsed = drawRow({ fold: { isOpen: false, onToggle: noop } });
    const expanded = drawRow({ fold: { isOpen: true, onToggle: noop } });
    expect(buttonLabelsOf(collapsed)).toContain("Expand Roadmap");
    expect(collapsed).toMatch(/<button\b[^>]*aria-expanded="false"[^>]*aria-label="Expand Roadmap"/);
    expect(buttonLabelsOf(expanded)).toContain("Collapse Roadmap");
    expect(expanded).toMatch(/<button\b[^>]*aria-expanded="true"[^>]*aria-label="Collapse Roadmap"/);
  });

  it.each([
    ["Expand Roadmap", false],
    ["Collapse Roadmap", true],
  ])("tells the web the fold's state on its %s button", (fold, isOpen) => {
    expect(drawRow({ fold: { isOpen, onToggle: noop } })).toMatch(
      new RegExp(`<button\\b[^>]*aria-expanded="${isOpen}"[^>]*aria-label="${fold}"`),
    );
  });

  it("offers no fold button where there is nothing to fold", () => {
    expect(buttonLabelsOf(drawRow({ fold: { isOpen: true, onToggle: null } }))).toEqual(["Roadmap"]);
  });

  it("offers no fold button on a row with no fold place", () => {
    expect(buttonLabelsOf(drawRow({}))).toEqual(["Roadmap"]);
  });

  it("disables an action that is already at work", () => {
    expect(drawRow({ action: { ...archive, isDisabled: true } })).toMatch(
      /<button\b[^>]*\bdisabled=""[^>]*aria-label="Archive Roadmap"/,
    );
  });
});
