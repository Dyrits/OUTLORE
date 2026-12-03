import { memo } from "react";
import { ActionMenu } from "../ui/actionMenu";
import { ExpandPaneButton, FoldPaneButton } from "../ui/questHeaderButtons";
import { PaneDragHandle } from "./paneDrag";
import { type PaneKind, type PaneMenuItem, paneMenuItemsOf } from "./paneHostRules";
import { listedEdgesOf } from "./paneMoves";
import type { PaneActions } from "./useStableActions";

const foldLabels = {
  channel: "Fold the channel",
  errand: "Fold the errand",
  quest: "Fold the quest",
  starter: "Fold the errand",
} as const satisfies Record<PaneKind, string>;

/** What a pane's header buttons depend on, as plain values so an unchanged pane keeps still. */
export type PaneControls = {
  readonly canSplitDown: boolean;
  readonly canSplitRight: boolean;
  readonly hasClosedPanes: boolean;
  readonly hasMultiplePanes: boolean;
  /** Whether a quest is open: the channel on its own has no panes to arrange. */
  readonly hasQuest: boolean;
  /** The sides the pane can move toward, as `movableEdgesOf` joins them. */
  readonly movableEdges: string;
  readonly pinLabel: "Pin" | "Unpin" | null;
};

const runnerOf = (actions: PaneActions, paneId: string) =>
  ({
    close: () => actions.close(paneId),
    "move-down": () => actions.moveToward(paneId, "bottom"),
    "move-left": () => actions.moveToward(paneId, "left"),
    "move-right": () => actions.moveToward(paneId, "right"),
    "move-up": () => actions.moveToward(paneId, "top"),
    pin: actions.togglePin,
    "reopen-closed": actions.reopenClosed,
    "split-down": () => actions.split(paneId, "bottom"),
    "split-right": () => actions.split(paneId, "right"),
    unpin: actions.togglePin,
  }) satisfies Record<PaneMenuItem["action"], () => void>;

/** The end of a pane's header: the drag grip, Expand and Fold among several panes, and the pane menu. */
export const PaneChrome = memo(function PaneChrome({
  actions,
  canSplitDown,
  canSplitRight,
  hasClosedPanes,
  hasMultiplePanes,
  hasQuest,
  movableEdges,
  paneId,
  paneKind,
  pinLabel,
}: PaneControls & { actions: PaneActions; paneId: string; paneKind: PaneKind }) {
  // The channel alone has nothing to close: folding it is how it leaves a quest's panes.
  const hasMenu = hasQuest && (hasMultiplePanes || paneKind !== "channel");
  const items = paneMenuItemsOf({
    canSplitDown,
    canSplitRight,
    hasClosedPanes,
    movableEdges: listedEdgesOf(movableEdges),
    paneKind,
    pinLabel,
  });
  const runners = runnerOf(actions, paneId);
  return (
    <>
      {hasMultiplePanes && (
        <>
          <PaneDragHandle label="this pane" paneId={paneId} />
          <ExpandPaneButton onPress={() => actions.expand(paneId)} />
          <FoldPaneButton label={foldLabels[paneKind]} onPress={() => actions.fold(paneId)} />
        </>
      )}
      {hasMenu && (
        <ActionMenu
          accessibilityLabel="Pane menu"
          actions={items.map((item) => ({ label: item.label, onPress: runners[item.action] }))}
        />
      )}
    </>
  );
});
