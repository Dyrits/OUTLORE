import { act, createElement } from "react";
import { Dimensions } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import { chooseIslands } from "../../src/foundation/islands";
import { defaultIslands } from "../../src/foundation/islandsRules";
import { EdgeResizer } from "../../src/shell/edgeResizer";
import { DockedSidebarResizer } from "../../src/shell/wideShellSidebar";
import { flush } from "../fixtures/fakeRealmHost";
import { markupOf } from "../fixtures/renderedButtons";
import {
  calm,
  channelRequests,
  connectHost,
  prime,
  requestsOf,
  stageElementOf,
  wideWindow,
} from "../fixtures/stageFixtures";
import { createStandInPage } from "../fixtures/standInPage";

const cleanups: Array<() => void> = [];

afterEach(() => {
  act(() => chooseIslands(defaultIslands));
  for (const cleanup of cleanups.splice(0)) cleanup();
});

describe("drawing a pane's resize strip", () => {
  it("applies the computed left offset and width to the rendered separator", () => {
    const flat = markupOf(
      createElement(EdgeResizer, {
        label: "Resize the sidebar",
        leastWidth: 240,
        onChange: () => {},
        onRelease: () => {},
        side: "end",
        width: 240,
        windowWidth: 1440,
      }),
    );
    expect(flat).toContain("left:236px");
    expect(flat).toContain("width:8px");

    const islands = markupOf(
      createElement(DockedSidebarResizer, {
        gap: 8,
        side: "end",
        width: 240,
        windowWidth: 1440,
      }),
    );
    expect(islands).toContain("left:236px");
    expect(islands).toContain("width:16px");
  });

  it("wires the stage's active gap into the side panel's resize strip in Islands and Flat layouts", async () => {
    Dimensions.set({ window: wideWindow });
    const { client } = await connectHost();
    await prime(client, [...channelRequests, ...requestsOf(calm)]);
    const page = createStandInPage();
    cleanups.push(() => {
      page.unmount();
      client.close();
    });

    const drawStage = async () => {
      page.render(
        stageElementOf(client, {
          onOpenChannel: () => {},
          onOpenErrand: () => {},
          onOpenMission: () => {},
          onOpenThread: () => {},
        }),
      );
      await act(async () => {
        await flush();
      });
    };

    const panelSeparator = () =>
      page.select(
        (element) =>
          element.getAttribute("role") === "separator" && element.getAttribute("aria-label") === "Resize the panel",
      )[0];

    act(() => chooseIslands({ ...defaultIslands, gap: 14, layout: "islands" }));
    await drawStage();
    const islandsSeparator = panelSeparator();
    expect(islandsSeparator).toBeDefined();
    expect(islandsSeparator?.style.left).toBe("-18px");
    expect(islandsSeparator?.style.width).toBe("22px");

    act(() => chooseIslands({ ...defaultIslands, layout: "flat" }));
    await drawStage();
    const flatSeparator = panelSeparator();
    expect(flatSeparator).toBeDefined();
    expect(flatSeparator?.style.left).toBe("-4px");
    expect(flatSeparator?.style.width).toBe("8px");
  });
});
