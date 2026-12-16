import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { closedColumn, initialColumnState } from "../../src/shell/columns/columnState";
import { type ColumnGestures, useColumnGestures } from "../../src/shell/columns/useColumnGestures";

const noop = () => {};

describe("bringing the quest column back from a notch", () => {
  it("shows the column again and leaves its open quest or list as it was", () => {
    const closed = closedColumn(initialColumnState, "quest");
    const setColumns = vi.fn();
    const setQuestListShown = vi.fn();
    let gestures: ColumnGestures | null = null;
    renderToStaticMarkup(
      createElement(() => {
        gestures = useColumnGestures({
          columns: closed,
          isErrandShown: false,
          isFoldShown: false,
          isParked: false,
          isQuestShown: false,
          missionId: null,
          notchIds: () => [],
          onOpenMission: noop,
          onOpenThread: noop,
          openThread: null,
          setColumns,
          setQuestListShown,
          shown: ["channel"],
        });
        return null;
      }),
    );
    (gestures as ColumnGestures | null)?.onReveal("quest");
    expect(setQuestListShown).not.toHaveBeenCalled();
    expect(setColumns).toHaveBeenCalledOnce();
    expect(setColumns.mock.calls[0]?.[0](closed).isQuestPanelShown).toBe(true);
  });
});
