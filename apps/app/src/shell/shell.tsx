import { useCallback, useState } from "react";
import { useWindowDimensions } from "react-native";
import { pageBackdropOf } from "../foundation/backdrop";
import { useActiveHost } from "../foundation/hostContext";
import { useIslandFrame } from "../foundation/islands";
import { QuestPanelSetter, TopBarShown } from "../foundation/shellContext";
import { NarrowShell } from "./narrowShell";
import type { QuickOpenWindowState, ShellProps } from "./shellProps";
import { useDetailsColumn } from "./useDetailsColumn";
import { usePageBackdrop } from "./usePageBackdrop";
import { WideShell } from "./wideShell";
import { hasConversationPanes } from "./windowView";

/** The window width from which the sidebar shows beside the content; narrower windows keep the screens' own links. */
const sidebarBreakpoint = 820;

/**
 * The window's frame: on a wide window the sidebar, floating over the panes until the pointer asks for it or docked
 * beside them (CHG-0560), under a top bar over the content; on a narrow one the content alone.
 */
export function Shell(props: ShellProps) {
  const { width } = useWindowDimensions();
  const { hostId } = useActiveHost();
  const hasRail = width >= sidebarBreakpoint;
  // The Islands layout floats the sidebar, each pane, the content, and the quest panel as panels on a canvas, in any
  // theme (CHG-0672); the narrow window below keeps its flat frame.
  const islands = useIslandFrame();
  // The Islands canvas and its glow are the page behind the app.
  usePageBackdrop(pageBackdropOf({ hasRail, islandBase: islands?.base ?? null, islandGlow: islands?.glow ?? null }));
  // Quick open is a window over the panes of a wide window: the search field and its chords show it; the Shell holds its
  // state, so crossing the width breakpoint keeps the window as it was.
  const [isQuickOpenShown, setIsQuickOpenShown] = useState(false);
  const openQuickOpen = useCallback(() => setIsQuickOpenShown(true), []);
  const closeQuickOpen = useCallback(() => setIsQuickOpenShown(false), []);
  const quickOpen: QuickOpenWindowState = {
    isVisible: isQuickOpenShown,
    onClose: closeQuickOpen,
    onOpen: openQuickOpen,
  };
  const { ritualForm } = props.location;
  const { details, rightPanel } = props;
  const hasPanes = hasConversationPanes(props.location);
  const column = useDetailsColumn({
    details,
    hasRail,
    isChroniclerOpen: hasRail && hasPanes,
    isQuestOpen: props.openMission !== null,
    rightPanel,
  });
  // A narrow window has the top bar over the content, and the floating bar of tabs over both (CHG-0773).
  const showsDetails = ritualForm === null && column.isPanelShown;
  if (!hasRail) {
    return (
      <QuestPanelSetter.Provider value={column.setPanel}>
        <TopBarShown.Provider value={true}>
          <NarrowShell
            client={props.client}
            details={details}
            dispatch={props.dispatch}
            // The bar's choices belong to one computer: another host starts with none.
            key={hostId ?? "this-computer"}
            location={props.location}
            panelColumn={column.panelColumn}
            showsDetails={showsDetails}
          >
            {props.children}
          </NarrowShell>
        </TopBarShown.Provider>
      </QuestPanelSetter.Provider>
    );
  }
  return <WideShell {...props} column={column} quickOpen={quickOpen} />;
}
