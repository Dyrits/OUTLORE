import { createElement } from "react";
import { Text } from "react-native";
import { describe, expect, it } from "vitest";
import { CountBadge, SidebarEntry } from "../../src/shell/realmSidebar/sidebarEntry";
import { SidebarHeading } from "../../src/shell/realmSidebar/sidebarHeading";
import { buttonLabelsOf, markupOf, nestedButtonCountOf } from "../fixtures/renderedButtons";

const noop = () => {};

describe("drawing an entry of the sidebar outside its tree", () => {
  const drawEntry = (props: Partial<Parameters<typeof SidebarEntry>[0]>) =>
    markupOf(
      createElement(SidebarEntry, {
        label: "Roadmap, Outlore",
        mark: createElement(Text, null, "MARK"),
        onPress: noop,
        shape: "card",
        title: "Roadmap",
        ...props,
      }),
    );

  it("is one button that holds the mark, the title, the line under it and what trails, in that order", () => {
    const markup = drawEntry({ meta: "META", trailing: createElement(Text, null, "TRAIL") });
    expect(buttonLabelsOf(markup)).toEqual(["Roadmap, Outlore"]);
    expect(nestedButtonCountOf(markup)).toBe(0);
    const places = ["MARK", "Roadmap</div>", "META", "TRAIL"].map((part) => markup.indexOf(part));
    expect(places).toEqual([...places].sort((left, right) => left - right));
    expect(places[0]).toBeGreaterThan(-1);
  });

  it("draws no second line on a line entry", () => {
    expect(drawEntry({ meta: "META", shape: "line" })).not.toContain("META");
  });

  it("announces the entry that is selected as the current one, and no other", () => {
    expect(drawEntry({ isAnnouncedSelected: true })).toContain('aria-current="true"');
    expect(drawEntry({ isAnnouncedSelected: false })).not.toContain("aria-current");
    expect(drawEntry({})).not.toContain("aria-current");
  });

  it("tints a card that waits and a selected entry unlike a resting one", () => {
    const resting = drawEntry({});
    expect(drawEntry({ isHot: true })).not.toBe(resting);
    expect(drawEntry({ isSelected: true })).not.toBe(resting);
    expect(drawEntry({ isHot: true })).not.toBe(drawEntry({ isSelected: true }));
    // A line keeps its title as it is, so only the background can tell it is selected.
    expect(drawEntry({ isSelected: true, shape: "line" })).not.toBe(drawEntry({ shape: "line" }));
  });
});

describe("the sidebar's count badge and section title", () => {
  it("draws each tone its own way and names the count only when asked", () => {
    const badge = (tone: "empty" | "quiet" | "waiting", label?: string) =>
      markupOf(createElement(CountBadge, { count: 3, label, tone }));
    expect(new Set([badge("empty"), badge("quiet"), badge("waiting")]).size).toBe(3);
    expect(badge("quiet", "3 errands")).toContain('aria-label="3 errands"');
    expect(badge("quiet")).not.toContain("aria-label");
  });

  it("sets a title apart from what stands above it only where the list has no gap of its own", () => {
    const heading = (isSpaced: boolean) => markupOf(createElement(SidebarHeading, { isSpaced, title: "Outposts" }));
    expect(heading(false)).toContain("Outposts");
    expect(heading(true)).not.toBe(heading(false));
  });
});
