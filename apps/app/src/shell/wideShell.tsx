import { useCallback, useEffect, useMemo } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { useFrameRoles } from "../foundation/frameRoles";
import {
  CompanionDockActions,
  CompanionsPageLink,
  CompanionTabOf,
  QuestPanelSetter,
  QuestTabButtonContext,
  SidebarShown,
  TopBarShown,
} from "../foundation/shellContext";
import { chooseSidebarPinned, useSidebarPreference } from "../foundation/sidebarPreference";
import { DesktopQuickOpen } from "./desktopQuickOpen";
import { EdgeResizer } from "./edgeResizer";
import { sidebarPageOf } from "./placeCatalog";
import { minRailWidth } from "./railStorage";
import { railStore, toggleDockedRail, useRailState } from "./railStore";
import type { QuickOpenWindowState, ShellProps } from "./shellProps";
import { handleSize, useShellStyles } from "./shellStyles";
import { Sidebar, withSidebarClosed } from "./sidebar";
import { SidebarOverlay } from "./sidebarOverlay";
import { sidebarStanceOf } from "./stage";
import { PanelIcon, TopBar } from "./topBar";
import type { useDetailsColumn } from "./useDetailsColumn";
import { useSidebarHotkey } from "./useSidebarHotkey";
import { useSidebarOverlay } from "./useSidebarOverlay";
import { useTuckedSidebarButton } from "./useTuckedSidebarButton";
import { hasConversationPanes } from "./windowView";

/** Props for the wide window's frame, which the Shell hands it once it knows the window is wide. */
export type WideShellProps = Omit<ShellProps, "details" | "dispatch" | "onOpenChronicle" | "rightPanel"> & {
  readonly column: ReturnType<typeof useDetailsColumn>;
  /** Quick open's window, which the Shell owns so crossing the width breakpoint keeps it open. */
  readonly quickOpen: QuickOpenWindowState;
};

/** The wide window's frame: the sidebar floating over the panes or docked beside them, under a top bar, with Quick open over both. */
export function WideShell({
  children,
  client,
  column,
  isWorkshopOpen,
  location,
  onOpenArchive,
  onOpenChannel,
  onOpenCompanions,
  onOpenInbox,
  onOpenLore,
  onOpenMission,
  onOpenReserves,
  onOpenThread,
  onWorkshop,
  openMission,
  openThread,
  quickOpen,
}: WideShellProps) {
  const local = useShellStyles();
  const { width } = useWindowDimensions();
  // The Islands layout floats the sidebar, each pane, the content, and the quest panel as panels on a canvas, in any
  // theme (CHG-0672).
  const frame = useFrameRoles();
  const { isPinned, mode, side } = useSidebarPreference();
  // The rail's hidden state and width live in a store the stage reads too, so both stand on one answer.
  const rail = useRailState();
  const { isHidden } = rail;
  const { isVisible: isQuickOpenShown, onClose: closeQuickOpen, onOpen: openQuickOpen } = quickOpen;
  const {
    frameSide,
    gap: frameGap,
    hotkey,
    placement,
    railWidth,
  } = sidebarStanceOf({
    islandGap: frame.gap,
    isPinned,
    mode,
    rail,
    side,
    windowWidth: width,
  });
  // The overlay's own pointer, button and key rules apply in both of its states; a pinned sidebar stands in the frame.
  const isOverlay = mode === "overlay";
  const isFloating = placement === "floating";
  const togglePin = useCallback(() => chooseSidebarPinned(!isPinned), [isPinned]);
  const overlay = useSidebarOverlay({ isEnabled: isFloating, panelWidth: railWidth, side, windowWidth: width });
  const { ritualForm } = location;
  const { close: closeSidebar } = overlay;
  useEffect(() => {
    if (ritualForm !== null) closeSidebar();
  }, [closeSidebar, ritualForm]);
  const hasPanes = hasConversationPanes(location);
  const hotkeyAction = useMemo(
    () => ({ "toggle-floating": overlay.toggle, "toggle-pin": togglePin, "toggle-rail": toggleDockedRail })[hotkey],
    [hotkey, overlay.toggle, togglePin],
  );
  useSidebarHotkey(hotkeyAction);
  // The sidebar and the top bar are panels of their own: they get only what they show, each with one identity, so
  // another panel's change, such as the details column opening, leaves them as they are.
  const sidebarProps = useMemo(
    () => ({
      activeChannelId: location.place === "Channel" ? (location.listedOutpost?.id ?? null) : void 0,
      client,
      isWorkshopOpen,
      onOpenArchive,
      onOpenChannel,
      onOpenCompanions,
      onOpenInbox,
      onOpenLore,
      onOpenMission,
      onOpenQuickOpen: openQuickOpen,
      onOpenReserves,
      onOpenThread,
      onWorkshop,
      openMission,
      // A quest or errand on show keeps the place it was opened from, whose row then stands down.
      openPage: openMission === null ? sidebarPageOf(location.place) : null,
      openThread,
    }),
    [
      client,
      isWorkshopOpen,
      location.listedOutpost?.id,
      location.place,
      onOpenArchive,
      onOpenChannel,
      onOpenCompanions,
      onOpenInbox,
      onOpenLore,
      onOpenMission,
      onOpenReserves,
      onOpenThread,
      onWorkshop,
      openMission,
      openQuickOpen,
      openThread,
    ],
  );
  // Choosing something in the floating sidebar puts it away, so the panes are not left covered.
  const overlayProps = useMemo(() => withSidebarClosed(sidebarProps, closeSidebar), [closeSidebar, sidebarProps]);
  const topBarSidebar = useTuckedSidebarButton({
    client,
    hotkeyAction,
    isOverlay,
    isPinned,
    isTucked: frameSide === null,
    side,
    togglePin,
  });
  const { companionDock, isCompanionShown, pillId, questWidth } = column;
  const hasLeftRail = frameSide === "left";
  const hasRightRail = frameSide === "right";
  // In the Islands layout the content is an island of its own, except where it holds the panes, which are islands each:
  // a quest's panes, or the outpost's channel alone.
  const isPaneRow = hasPanes && ritualForm === null;
  const panelStyle = frame.panelOf({ hasLeftRail, isPaneRow });
  const sidebar = <Sidebar {...sidebarProps} hasLeftDivider={hasRightRail} isDocked width={railWidth} />;
  const floatingSidebar = (
    <SidebarOverlay isOpen={overlay.isOpen} side={side} width={railWidth}>
      <Sidebar {...overlayProps} width={railWidth} />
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
        <CompanionsPageLink.Provider value={onOpenCompanions}>
          <CompanionDockActions.Provider value={companionDock}>
            <CompanionTabOf.Provider value={isCompanionShown ? pillId : null}>
              <TopBarShown.Provider value={true}>
                <QuestTabButtonContext.Provider value={column.questTabButton}>
                  <View style={[local.window, frame.window]}>
                    <TopBar details={null} sidebar={topBarSidebar} />
                    <View style={[local.body, frame.body]}>
                      <View style={[local.frame, frame.frame]}>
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
                        <View role="main" style={[local.panel, panelStyle]}>
                          {children}
                        </View>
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
        </CompanionsPageLink.Provider>
      </SidebarShown.Provider>
    </QuestPanelSetter.Provider>
  );
}
