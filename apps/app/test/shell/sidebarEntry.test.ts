import { createElement } from "react";
import { Text } from "react-native";
import { describe, expect, it } from "vitest";
import { CountBadge, SidebarEntry } from "../../src/shell/realmSidebar/sidebarEntry";
import { buttonLabelsOf, markupOf, nestedButtonCountOf } from "../fixtures/renderedButtons";

const noop = () => {};

describe("drawing an entry of the sidebar outside its tree", () => {
  const drawEntry = (props: Partial<Parameters<typeof SidebarEntry>[0]>) =>
    markupOf(
      createElement(SidebarEntry, {
        label: "Roadmap, Outlore",
        mark: createElement(Text, null, "MARK"),
        onPress: noop,
        title: "Roadmap",
        ...props,
      }),
    );

  it("is one button that holds the mark, the title and what trails, in that order", () => {
    const markup = drawEntry({ trailing: createElement(Text, null, "TRAIL") });
    expect(buttonLabelsOf(markup)).toEqual(["Roadmap, Outlore"]);
    expect(nestedButtonCountOf(markup)).toBe(0);
    const places = ["MARK", "Roadmap</div>", "TRAIL"].map((part) => markup.indexOf(part));
    expect(places).toEqual([...places].sort((left, right) => left - right));
    expect(places[0]).toBeGreaterThan(-1);
  });

  it("announces the entry that is selected as the current one, and no other", () => {
    expect(drawEntry({ isAnnouncedSelected: true })).toContain('aria-current="true"');
    expect(drawEntry({ isAnnouncedSelected: false })).not.toContain("aria-current");
    expect(drawEntry({})).not.toContain("aria-current");
  });

  it("tints a selected entry unlike a resting one", () => {
    expect(drawEntry({ isSelected: true })).not.toBe(drawEntry({}));
  });
});

describe("the sidebar's count badge", () => {
  it("draws each tone its own way and names the count only when asked", () => {
    const badge = (tone: "empty" | "waiting", label?: string) =>
      markupOf(createElement(CountBadge, { count: 3, label, tone }));
    expect(new Set([badge("empty"), badge("waiting")]).size).toBe(2);
    expect(badge("waiting", "3 errands")).toContain('aria-label="3 errands"');
    expect(badge("waiting")).not.toContain("aria-label");
  });
});
