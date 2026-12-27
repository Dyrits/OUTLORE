import { memo, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useFrameRoles } from "../foundation/frameRoles";
import type { PhoneHeader } from "../foundation/shellContext";
import { UpdateNotice } from "../updates";
import { useEqualWidthsButton } from "./columns/equalWidthsButton";
import { PaneButton } from "./paneStrip";
import { TopBarBackButton } from "./topBarBackButton";
import { type TopBarSidebar, TopBarSidebarButton } from "./topBarSidebarButton";
import { useTopBarStyles } from "./topBarStyles";
import { dragRegion, noDragRegion } from "./windowRegions";

// The window's top bars, wide and narrow, and the column that holds the quest panel.

/** Whether the desktop window has no system title bar, so the top bar takes its place. */
export const hasOwnTitleBar = typeof window !== "undefined" && window.outlore?.hasOwnTitleBar === true;

/**
 * The quest's side panel as the top bar offers it: whether it shows, and how to show or hide it. `isPinned` keeps the
 * panel open with no way to hide it, as on the quest board, where it always has something to show.
 */
export type DetailsToggle = { isOpen: boolean; isPinned?: boolean; onToggle: () => void };

/** The width of the quest panel's column on a wide window. */
export const questColumnWidth = 360;

/** The icon of a window with its left panel: the rail's collapse and expand button. */
export function PanelIcon({ side = "left" }: { side?: "left" | "right" }) {
  const local = useTopBarStyles();
  return (
    <View style={[local.panelIcon, side === "right" && local.panelIconRight]}>
      <View style={side === "left" ? local.panelIconLeft : local.panelIconEnd} />
    </View>
  );
}

/**
 * The wide window's top bar: the host menu at its start and, at the end, the quest panel's icon, the Equal widths
 * button while the Islands columns show (realm-workspaces, task 07), and the sidebar's pin button. The errand panel has
 * no button here: its notches and an opened errand bring it back. It names no place: the rail and the screens say
 * where the owner is.
 */
export const TopBar = memo(function TopBar({
  details,
  sidebar,
}: {
  /** The icon that shows or hides the quest's side panel; none outside a quest. */
  details: DetailsToggle | null;
  /** The button that pins, unpins, or opens a tucked sidebar; carries the Realm Crest and Inbox count while tucked. */
  sidebar?: TopBarSidebar;
}) {
  const local = useTopBarStyles();
  const frame = useFrameRoles();
  // On the Islands canvas, the canvas's own color would hide the pressed state.
  const active = frame.topIconActive;
  // The Equal widths button, published by the column host while its columns show (realm-workspaces, task 07).
  const equalWidths = useEqualWidthsButton();
  const sidebarButton = sidebar !== undefined && (
    <TopBarSidebarButton
      activeStyle={active}
      baseStyle={local.topIcon}
      icon={<PanelIcon side={sidebar.side} />}
      sidebar={sidebar}
    />
  );
  return (
    // As the macOS title bar the bar drags the window, and leaves room for the traffic lights at its start.
    // In the Islands layout, the wide window's bar lies on the canvas above the islands.
    <View
      role="banner"
      style={[local.topBar, frame.topBar, hasOwnTitleBar && local.topBarTitle, hasOwnTitleBar && dragRegion]}
    >
      {sidebar?.side === "left" && sidebarButton}
      <View style={local.spacer} />
      <View style={noDragRegion}>
        <UpdateNotice />
      </View>
      {details !== null && details.isPinned !== true && (
        <Pressable
          accessibilityLabel={details.isOpen ? "Hide quest panel" : "Show quest panel"}
          accessibilityRole="button"
          onPress={details.onToggle}
          style={({ pressed }) => [local.topIcon, (pressed || details.isOpen) && active, noDragRegion]}
        >
          <PanelIcon side="right" />
        </Pressable>
      )}
      {equalWidths !== null && (
        <View style={noDragRegion}>
          <PaneButton glyph="↔" label="Equal widths" onPress={equalWidths.onEqualize} />
        </View>
      )}
      {sidebar?.side === "right" && sidebarButton}
    </View>
  );
});

/**
 * The narrow window's top bar, over every screen but a tab's first one: Back at its start, then the name of the screen
 * or, in a conversation, the title it handed over, and at its end the actions the desktop's pane header carries (new
 * quest, mark as done, archive).
 */
export function NarrowTopBar({
  header,
  onBack,
  title,
}: {
  /** The conversation's own title and actions, which it hands over while it is on show. */
  header: PhoneHeader | null;
  /** Does what the phone's own Back does. */
  onBack: () => void;
  /** What the bar names where the screen has no header of its own. */
  title: string | null;
}) {
  const local = useTopBarStyles();
  return (
    <View
      role="banner"
      style={[local.topBar, local.narrowBar, hasOwnTitleBar && local.topBarTitle, hasOwnTitleBar && dragRegion]}
    >
      <View style={noDragRegion}>
        <TopBarBackButton onPress={onBack} />
      </View>
      <View style={local.narrowTitleBox}>
        {header !== null ? (
          header.title
        ) : (
          <Text numberOfLines={1} style={local.narrowTitle}>
            {title}
          </Text>
        )}
      </View>
      <View style={noDragRegion}>
        <UpdateNotice />
      </View>
      <View style={[local.narrowActions, noDragRegion]}>{header?.actions}</View>
    </View>
  );
}

/**
 * The quest panel's column. On a wide window it stands below the top bar, which spans the window, with no header of its
 * own (the top bar's icon hides it) and an `edge` strip the owner drags to widen it; on a narrow one it takes the
 * content's place, under a header with a way back and the quest's name.
 */
export function QuestColumn({
  children,
  edge,
  isWide,
  onClose,
  questTitle,
  tabs,
  width,
}: {
  children: ReactNode;
  /** The strip on the column's left edge that resizes it; wide windows only. */
  edge?: ReactNode;
  isWide: boolean;
  /** Hides the panel; none when the panel is pinned open. */
  onClose: (() => void) | null;
  /** Tabs drawn above the content on a wide window, such as Quest and Companion. */
  tabs?: ReactNode;
  /** The quest the panel is about, named under the narrow window's heading. */
  questTitle: string | null;
  /** The column's width on a wide window. */
  width: number;
}) {
  const local = useTopBarStyles();
  const frame = useFrameRoles();
  if (isWide)
    return (
      <View style={[local.questColumn, frame.questColumn, { width }]}>
        {edge}
        <View style={[local.questBody, frame.island]}>
          {tabs}
          {children}
        </View>
      </View>
    );
  return (
    <View style={local.questColumnNarrow}>
      <View
        role="banner"
        style={[local.topBar, local.narrowBar, hasOwnTitleBar && local.topBarTitle, hasOwnTitleBar && dragRegion]}
      >
        {onClose !== null && (
          <View style={noDragRegion}>
            <TopBarBackButton label="Hide quest panel" onPress={onClose} />
          </View>
        )}
        <View style={local.detailsHeading}>
          <Text accessibilityRole="header" style={local.narrowTitle}>
            Details
          </Text>
          {questTitle !== null && (
            <Text numberOfLines={1} style={local.detailsSubtitle}>
              {questTitle}
            </Text>
          )}
        </View>
      </View>
      <View style={local.questBody}>{children}</View>
    </View>
  );
}
