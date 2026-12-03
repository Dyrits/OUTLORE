import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { usePaneAsks } from "../../src/shell/usePaneAsks";
import type { PaneActions } from "../../src/shell/useStableActions";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
});

type Asks = Omit<Parameters<typeof usePaneAsks>[0], "actions">;

const ignore = () => {};

// A component that draws nothing, which runs the hook under test.
function AsksProbe(asks: Parameters<typeof usePaneAsks>[0]) {
  usePaneAsks(asks);
  return null;
}

const mountAsks = (initial: Partial<Asks>) => {
  const heard: string[] = [];
  const actions: PaneActions = {
    close: ignore,
    dropConversation: ignore,
    expand: ignore,
    focus: ignore,
    fold: ignore,
    move: ignore,
    moveToward: ignore,
    openChannelQuest: ignore,
    openChannelThread: ignore,
    openList: (paneId) => heard.push(`list ${paneId}`),
    openThread: ignore,
    reopenClosed: () => heard.push("reopen"),
    split: ignore,
    startErrand: ignore,
    togglePin: ignore,
  };
  const root = createStandInRoot();
  roots.push(root);
  const render = (asks: Partial<Asks>) =>
    root.render(
      createElement(AsksProbe, {
        actions,
        errandsRequest: null,
        questPaneId: "quest",
        questsRequest: null,
        reopenPaneCount: 0,
        ...asks,
      }),
    );
  render(initial);
  return { heard, render };
};

describe("answering what the window asks of the panes", () => {
  it("lists a quest's errands once its panes are loaded, once for each ask", () => {
    const errandsRequest = {};
    const asks = mountAsks({ errandsRequest, questPaneId: null });
    expect(asks.heard).toEqual([]);
    asks.render({ errandsRequest });
    asks.render({ errandsRequest });
    expect(asks.heard).toEqual(["list quest"]);
  });

  it("reopens a pane each time it is asked for, and not for an ask made before the panes were there", () => {
    const asks = mountAsks({ reopenPaneCount: 2 });
    asks.render({ reopenPaneCount: 3 });
    expect(asks.heard).toEqual(["reopen"]);
  });

  it("drops a reopen asked while no quest is loaded", () => {
    const asks = mountAsks({ questPaneId: null });
    asks.render({ questPaneId: null, reopenPaneCount: 1 });
    asks.render({ reopenPaneCount: 1 });
    expect(asks.heard).toEqual([]);
  });
});
