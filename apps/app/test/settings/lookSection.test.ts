import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { SidebarShown } from "../../src/foundation/shellContext";
import { LookSection } from "../../src/settings/lookSection";
import { buttonOf, mount, shows } from "../fixtures/mountedScreen";
import { press, propsOf } from "../fixtures/standInPage";

// Look and feel: the theme tiles, the preference rows of a wide window, and what a narrow one keeps (the redesign, batch 8).

const sectionOf = (hasSidebar: boolean, onStreamRepliesChange: (next: boolean) => void = () => {}) =>
  mount(
    createElement(
      SidebarShown.Provider,
      { value: hasSidebar },
      createElement(LookSection, { onStreamRepliesChange, shouldStreamReplies: true }),
    ),
  );

const wideOnly = ["Density", "Sidebar", "Realm switcher", "Window frame"];
const controlLabelled = (page: Awaited<ReturnType<typeof sectionOf>>, label: string) =>
  page.select((element) => element.getAttribute("aria-label") === label);

describe("the Workshop's Look and feel", () => {
  it("offers a wide window's preferences, the layout's own behind Adjust", async () => {
    const page = await sectionOf(true);
    for (const title of ["Theme", "Light or dark", "Text size", "Replies as they're written", ...wideOnly])
      expect(shows(page, title), title).toBe(true);
    expect(controlLabelled(page, "Layout")).toHaveLength(0);
    press(buttonOf(page, "Adjust"));
    expect(controlLabelled(page, "Layout")).not.toHaveLength(0);
    press(buttonOf(page, "Adjust"));
    expect(controlLabelled(page, "Layout")).toHaveLength(0);
  });

  it("leaves a narrow window without what only shapes the wide one", async () => {
    const page = await sectionOf(false);
    for (const title of ["Theme", "Light or dark", "Text size", "Replies as they're written"])
      expect(shows(page, title), title).toBe(true);
    for (const title of wideOnly) expect(shows(page, title), title).toBe(false);
  });

  it("turns the replies off from their row", async () => {
    const onStreamRepliesChange = vi.fn();
    const page = await sectionOf(false, onStreamRepliesChange);
    // react-native-web draws the switch as a checkbox, which tells of a change rather than a press.
    const [box] = page.select((element) => propsOf(element).type === "checkbox");
    if (box === undefined) throw new Error("No switch.");
    const change = propsOf(box).onChange;
    if (typeof change !== "function") throw new Error("The switch hears no change.");
    change({ nativeEvent: { target: { checked: false } } });
    expect(onStreamRepliesChange.mock.calls).toEqual([[false]]);
  });

  it("takes the pressed theme and Look, and marks them", async () => {
    const page = await sectionOf(true);
    press(buttonOf(page, "Tide"));
    press(buttonOf(page, "Dark"));
    expect(propsOf(buttonOf(page, "Tide"))["aria-pressed"]).toBe(true);
    expect(propsOf(buttonOf(page, "Dark"))["aria-checked"]).toBe(true);
  });

  it("takes a text size and a density, and marks them", async () => {
    const page = await sectionOf(true);
    for (const label of ["Large", "Compact"]) {
      press(buttonOf(page, label));
      expect(propsOf(buttonOf(page, label))["aria-checked"], label).toBe(true);
    }
    // Both are kept on the device: put back what the next test expects.
    press(buttonOf(page, "Default"));
    press(buttonOf(page, "Comfortable"));
  });
});
