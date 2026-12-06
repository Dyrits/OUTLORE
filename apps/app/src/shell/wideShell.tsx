import { useCallback, useEffect, useMemo } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { useIslandFrame } from "../foundation/islands";
import {
  CompanionDockActions,
  CompanionTabOf,
  QuestPanelSetter,
  QuestTabButtonContext,
  SidebarShown,
  TopBarShown,
} from "../foundation/shellContext";
import { chooseSidebarPinned, useSidebarPreference } from "../foundation/sidebarPreference";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms";
import { dockFrom, shellSidebarOf, sidebarInputOf } from "./columns";
import { DesktopQuickOpen } from "./desktopQuickOpen";
import { EdgeResizer } from "./edgeResizer";
import { minRailWidth } from "./railStorage";
import { railStore, toggleDockedRail, useRailState } from "./railStore";
import type { QuickOpenWindowState, ShellProps } from "./shellProps";
import { handleSize, useShellStyles } from "./shellStyles";
import { Sidebar, withSidebarClosed } from "./sidebar";
import { sidebarHotkeyOf } from "./sidebarHotkeyRules";
import { sidebarPlacementOf } from "./sidebarMode";
import { SidebarOverlay } from "./sidebarOverlay";
import { PanelIcon, TopBar } from "./topBar";
import type { useDetailsColumn } from "./useDetailsColumn";
import { useSidebarHotkey } from "./useSidebarHotkey";
import { useSidebarOverlay } from "./useSidebarOverlay";
import { hasConversationPanes } from "./windowView";

/** Props for the wide window's frame, which the Shell hands it once it knows the window is wide. */
export type WideShellProps = Omit<ShellProps, "details" | "dispatch" | "rightPanel"> & {
  /** Whether the page behind the app is cleared so the theme's Custom backdrop shows. */
  readonly clearGround: boolean;
  readonly column: ReturnType<typeof useDetailsColumn>;
  /** Quick open's window, which the Shell owns so crossing the width breakpoint keeps it open. */
  readonly quickOpen: QuickOpenWindowState;
};

/** The wide window's frame: the sidebar floating over the panes or docked beside them, under a top bar, with Quick open over both. */
export function WideShell({
  children,
  clearGround,
  client,
  column,
  isWorkshopOpen,
  location,
  onOpenArchive,
  onOpenChannel,
  onOpenChronicle,
  onOpenChronicler,
  onOpenInbox,
  onOpenLore,
  onOpenMission,
  onOpenThread,
  onWorkshop,
  openMission,
  openThread,
  quickOpen,
}: WideShellProps) {
  const local = useShellStyles();
  const { width } = useWindowDimensions();
  const { activeRealm, activeRealmId } = useRealms();
  // The Islands layout floats the sidebar, each pane, the content, and the quest panel as panels on a canvas, in any
  // theme (CHG-0672).
  const islands = useIslandFrame();
  const gap = islands?.gap ?? 0;
  const { isPinned, mode, side } = useSidebarPreference();
  // The columns are the wide window (realm-workspaces, task 09), so the shell follows the plan's sidebar answer:
  // below 1400 px the sidebar is tucked whatever the rail was, and a docked one takes the plan's width and gap.
  // The rail's hidden state and width live in a store the column host reads too, so both plan from one answer.
  const rail = useRailState();
  const { isHidden } = rail;
  const { isVisible: isQuickOpenShown, onClose: closeQuickOpen, onOpen: openQuickOpen } = quickOpen;
  const { isSidebarShownDocked, sidebarWidth: clampedRailWidth } = sidebarInputOf({
    isPinned,
    mode,
    rail,
    windowWidth: width,
  });
  const sidebarAnswer = shellSidebarOf({
    islandGap: gap,
    isSidebarShownDocked,
    railWidth: clampedRailWidth,
    windowWidth: width,
  });
  const placement = width < dockFrom ? "floating" : sidebarPlacementOf({ isPinned, mode });
  // The overlay's own pointer, button and key rules apply in both of its states; a pinned sidebar stands in the frame.
  const isOverlay = mode === "overlay";
  const isFloating = placement === "floating";
  const togglePin = useCallback(() => chooseSidebarPinned(!isPinned), [isPinned]);
  // Held to a quarter of the window again whenever the window changes size; the remembered width stays as dragged.
  const railWidth = sidebarAnswer.isDocked ? sidebarAnswer.sidebarWidth : clampedRailWidth;
  const frameGap = sidebarAnswer.gap;
  const overlay = useSidebarOverlay({ isEnabled: isFloating, panelWidth: railWidth, side, windowWidth: width });
  const { ritualForm } = location;
  const { close: closeSidebar } = overlay;
  useEffect(() => {
    if (ritualForm !== null) closeSidebar();
  }, [closeSidebar, ritualForm]);
  const hasPanes = hasConversationPanes(location);
  // Below 1400 px the key floats the sidebar; from there it pins or hides the rail.
  const hotkeyAction = useMemo(
    () =>
      ({ "toggle-floating": overlay.toggle, "toggle-pin": togglePin, "toggle-rail": toggleDockedRail })[
        sidebarHotkeyOf({ mode, windowWidth: width })
      ],
    [mode, overlay.toggle, togglePin, width],
  );
  useSidebarHotkey(hotkeyAction);
  // The sidebar and the top bar are panels of their own: they get only what they show, each with one identity, so
  // another panel's change, such as the details column opening, leaves them as they are.
  const sidebarProps = useMemo(
    () => ({
      activeChannelId: location.place === "Channel" ? (location.listedOutpost?.id ?? null) : undefined,
      client,
      isInboxSelected: location.place === "Inbox",
      isWorkshopOpen,
      onOpenArchive,
      onOpenChannel,
      onOpenChronicle,
      onOpenChronicler,
      onOpenInbox,
      onOpenLore,
      onOpenMission,
      onOpenQuickOpen: openQuickOpen,
      onOpenThread,
      onToggleSidebar: hotkeyAction,
      onWorkshop,
      openMission,
      openThread,
    }),
    [
      client,
      hotkeyAction,
      isWorkshopOpen,
      location.listedOutpost?.id,
      location.place,
      onOpenArchive,
      onOpenChannel,
      onOpenChronicle,
      onOpenChronicler,
      onOpenInbox,
      onOpenLore,
      onOpenMission,
      onOpenThread,
      onWorkshop,
      openMission,
      openQuickOpen,
      openThread,
    ],
  );
  // Choosing something in the floating sidebar puts it away, so the panes are not left covered.
  const overlayProps = useMemo(() => withSidebarClosed(sidebarProps, closeSidebar), [closeSidebar, sidebarProps]);
  const isTucked = isFloating || (placement === "docked" && isHidden);
  const { data: tuckedInbox } = useServiceQuery(
    client,
    isTucked ? { _tag: "ReadInbox", realmId: activeRealmId } : null,
  );
  const tuckedInboxCount = tuckedInbox?.rows.length ?? 0;
  const topBarSidebar = useMemo(() => {
    if (isTucked) {
      return {
        crest: activeRealm.crest,
        inboxCount: tuckedInboxCount,
        isPinned: false,
        label: tuckedInboxCount > 0 ? `Show sidebar, ${tuckedInboxCount} in Inbox (⌘B)` : "Show sidebar (⌘B)",
        onToggle: hotkeyAction,
        side,
      };
    }
    return isOverlay ? { isPinned, onToggle: togglePin, side } : undefined;
  }, [activeRealm.crest, hotkeyAction, isOverlay, isPinned, isTucked, side, togglePin, tuckedInboxCount]);
  const { companionDock, isCompanionShown, pillId, questWidth } = column;
  // A docked or pinned sidebar stands in the frame, at the left, or at the window's right edge when pinned there.
  const hasLeftRail = placement === "docked" ? !isHidden : placement === "pinned" && side === "left";
  const hasRightRail = placement === "pinned" && side === "right";
  // In the Islands layout the content is an island of its own, except where it holds the panes, which are islands each:
  // a quest's panes, or the outpost's channel alone.
  const isPaneRow = hasPanes && ritualForm === null;
  const panelStyle =
    islands === null ? hasLeftRail && local.panelDivider : isPaneRow ? local.panelOfIslands : islands.island;
  const sidebar = (
    <Sidebar {...sidebarProps} hasLeftDivider={hasRightRail} side={hasRightRail ? "right" : "left"} width={railWidth} />
  );
  const floatingSidebar = (
    <SidebarOverlay isOpen={overlay.isOpen} side={side} width={railWidth}>
      <Sidebar {...overlayProps} side={side} width={railWidth} />
      <EdgeResizer
        label="Resize the sidebar"
        leastWidth={minRailWidth}
        onChange={(next) => {
          overlay.setIsResizing(true);
          railStore.dragWidth(next);
        }}
        onRelease={(next) => {
          overlay.setIsResizing(false);
          railStore.keepWidth(next);
        }}
        side={side === "left" ? "end" : "start"}
        width={railWidth}
        windowWidth={width}
      />
    </SidebarOverlay>
  );
  return (
    <QuestPanelSetter.Provider value={column.setPanel}>
      <SidebarShown.Provider value={true}>
        <CompanionDockActions.Provider value={companionDock}>
          <CompanionTabOf.Provider value={isCompanionShown ? pillId : null}>
            <TopBarShown.Provider value={true}>
              <QuestTabButtonContext.Provider value={column.questTabButton}>
                <View style={[local.window, (islands !== null || clearGround) && local.islandWindow]}>
                  <TopBar details={null} sidebar={topBarSidebar} />
                  <View
                    style={[
                      local.body,
                      islands !== null && { gap: frameGap, paddingBottom: frameGap, paddingHorizontal: frameGap },
                    ]}
                  >
                    <View
                      style={[
                        local.frame,
                        clearGround && local.islandWindow,
                        islands !== null && [local.islandFrame, { gap: frameGap }],
                      ]}
                    >
                      {hasLeftRail && sidebar}
                      {hasLeftRail && (
                        <EdgeResizer
                          label="Resize the sidebar"
                          leastWidth={minRailWidth}
                          onChange={railStore.dragWidth}
                          onRelease={railStore.keepWidth}
                          side="end"
                          width={railWidth}
                          windowWidth={width}
                        />
                      )}
                      {placement === "docked" && (
                        <Pressable
                          accessibilityLabel={isHidden ? "Show sidebar (⌘B)" : "Hide sidebar (⌘B)"}
                          accessibilityRole="button"
                          onPress={toggleDockedRail}
                          style={({ pressed }) => [
                            local.handle,
                            isHidden ? local.handleTab : { left: railWidth + frameGap / 2 - handleSize / 2 },
                            pressed && local.handlePressed,
                          ]}
                        >
                          <PanelIcon />
                        </Pressable>
                      )}
                      <View style={[local.panel, panelStyle]}>{children}</View>
                    </View>
                    {!hasPanes && column.wideColumn}
                    {!hasPanes && column.hasEdgeHandle && (
                      <Pressable
                        accessibilityLabel={column.isColumnOpen ? "Hide quest panel" : "Show quest panel"}
                        accessibilityRole="button"
                        onPress={column.toggleColumn}
                        style={({ pressed }) => [
                          local.handle,
                          column.isColumnOpen
                            ? { right: questWidth + frameGap * 1.5 - handleSize / 2 }
                            : local.endHandleTab,
                          pressed && local.handlePressed,
                        ]}
                      >
                        <PanelIcon side="right" />
                      </Pressable>
                    )}
                    {hasRightRail && (
                      // A row, so the sidebar stretches to the window's height as it does in the frame.
                      <View style={{ flexDirection: "row", width: railWidth }}>
                        {sidebar}
                        <EdgeResizer
                          label="Resize the sidebar"
                          leastWidth={minRailWidth}
                          onChange={railStore.dragWidth}
                          onRelease={railStore.keepWidth}
                          side="start"
                          width={railWidth}
                          windowWidth={width}
                        />
                      </View>
                    )}
                    {isFloating && floatingSidebar}
                    <DesktopQuickOpen
                      client={client}
                      isVisible={isQuickOpenShown}
                      location={location}
                      onClose={closeQuickOpen}
                      onOpen={openQuickOpen}
                      onOpenArchive={onOpenArchive}
                      onOpenChannel={onOpenChannel}
                      onOpenChronicle={onOpenInbox}
                      onOpenLore={onOpenLore}
                      onOpenMission={onOpenMission}
                      onOpenThread={onOpenThread}
                      onWorkshop={onWorkshop}
                    />
                  </View>
                </View>
              </QuestTabButtonContext.Provider>
            </TopBarShown.Provider>
          </CompanionTabOf.Provider>
        </CompanionDockActions.Provider>
      </SidebarShown.Provider>
    </QuestPanelSetter.Provider>
  );
}
