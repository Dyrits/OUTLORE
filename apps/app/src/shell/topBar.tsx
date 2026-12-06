import type { RealmCrest } from "@outlore/contracts";
import { memo, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { headerIconTarget } from "../conversation/mobileHeader";
import { CrestView } from "../crest";
import { useIslandFrame } from "../foundation/islands";
import type { PhoneHeader } from "../foundation/shellContext";
import { useTheme } from "../foundation/theme";
import { HeaderSeparator, QuestPanelButton } from "../ui/questHeaderButtons";
import { UpdateNotice } from "../updates";
import { panelButtonIdOf } from "./columns/columnFocus";
import { useErrandPanelButton } from "./columns/errandPanelButton";
import { ErrandsMark } from "./notchMarks";
import { PaneButton } from "./paneStrip";
import { PhoneIcon } from "./phoneIcons";
import { useTopBarStyles } from "./topBarStyles";
import { dragRegion, noDragRegion } from "./windowRegions";

// The window's top bar: the host menu, the spending, the quest panel's icon, and the column that
// holds the quest panel.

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
 * The wide window's top bar: the host menu at its start and, at the end, the quest panel's icon, the errand panel's
 * button while the columns show (realm-workspaces, task 07), and the sidebar's pin button. It names no place: the rail
 * and the screens say where the owner is.
 */
export const TopBar = memo(function TopBar({
  details,
  sidebar,
}: {
  /** The icon that shows or hides the quest's side panel; none outside a quest. */
  details: DetailsToggle | null;
  /** The button that pins, unpins, or opens a tucked sidebar; carries the Realm Crest and Inbox count while tucked. */
  sidebar?: {
    readonly crest?: RealmCrest | undefined;
    readonly inboxCount?: number | undefined;
    readonly isPinned: boolean;
    readonly label?: string | undefined;
    readonly onToggle: () => void;
    readonly side: "left" | "right";
  };
}) {
  const local = useTopBarStyles();
  const islands = useIslandFrame();
  // On the Islands canvas, the canvas's own color would hide the pressed state.
  const isOnCanvas = islands !== null;
  const active = isOnCanvas ? local.topIconOnCanvas : local.topIconActive;
  // The errand panel's own button, published by the column host while the columns show (realm-workspaces, task 07).
  // It carries the id the host gives the focus to, after the panel it brings back or takes away (task 63).
  const errands = useErrandPanelButton();
  const { colors, stateTones } = useTheme();
  const errandButton = errands !== null && (
    <Pressable
      accessibilityLabel={errands.isShown ? "Hide errands" : "Show errands"}
      accessibilityRole="button"
      accessibilityState={{ expanded: errands.isShown }}
      aria-expanded={errands.isShown}
      nativeID={panelButtonIdOf("errand")}
      onPress={errands.onToggle}
      style={({ pressed }) => [local.topIcon, (pressed || errands.isShown) && active, noDragRegion]}
    >
      <ErrandsMark />
      {errands.needsOwner && (
        <View
          accessibilityLabel="Needs you"
          style={[local.needsOwnerDot, { backgroundColor: stateTones.Attention.color, borderColor: colors.page }]}
        />
      )}
    </Pressable>
  );
  const sidebarButton = sidebar !== undefined && (
    <Pressable
      accessibilityLabel={sidebar.label ?? (sidebar.isPinned ? "Unpin the sidebar (⌘B)" : "Pin the sidebar (⌘B)")}
      accessibilityRole="button"
      accessibilityState={{ selected: sidebar.isPinned }}
      onPress={sidebar.onToggle}
      style={({ pressed }) => [
        local.topIcon,
        sidebar.crest !== undefined && { flexDirection: "row", gap: 6, paddingHorizontal: 8, width: "auto" },
        (pressed || sidebar.isPinned) && active,
        noDragRegion,
      ]}
    >
      <PanelIcon side={sidebar.side} />
      {sidebar.crest !== undefined && <CrestView crest={sidebar.crest} isActive size={16} />}
      {(sidebar.inboxCount ?? 0) > 0 && (
        <Text style={{ color: colors.text, fontSize: 11, fontWeight: "600" }}>{sidebar.inboxCount}</Text>
      )}
    </Pressable>
  );
  return (
    // As the macOS title bar the bar drags the window, and leaves room for the traffic lights at its start.
    // In the Islands layout, the wide window's bar lies on the canvas above the islands.
    <View
      style={[
        local.topBar,
        isOnCanvas && local.topBarIsland,
        hasOwnTitleBar && local.topBarTitle,
        hasOwnTitleBar && dragRegion,
      ]}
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
      {errands?.onEqualizeWidths !== undefined && (
        <View style={noDragRegion}>
          <PaneButton glyph="↔" label="Equal widths" onPress={errands.onEqualizeWidths} />
        </View>
      )}
      {errandButton}
      {sidebar?.side === "right" && sidebarButton}
    </View>
  );
});

/**
 * The narrow window's top bar (CHG-0773): the side menu's button at its start, then the name of the screen or, in a
 * conversation, the title it handed over, and at its end the actions the desktop's pane header carries (new quest or
 * errand, mark as done, archive) and the quest panel's sword. The current Realm's Crest (realm-workspaces) stands
 * beside the title, dimmed when its host cannot be reached.
 */
export function NarrowTopBar({
  details,
  header,
  isMenuOpen,
  isRealmUnreachable = false,
  onMenu,
  realmCrest = null,
  title,
}: {
  details: DetailsToggle | null;
  /** The conversation's own title and actions, which it hands over while it is on show. */
  header: PhoneHeader | null;
  isMenuOpen: boolean;
  /** Whether the current Realm's host cannot be reached, which dims its Crest. */
  isRealmUnreachable?: boolean;
  onMenu: () => void;
  /** The current Realm's Crest, or null while no Realm card is known. */
  realmCrest?: RealmCrest | null;
  /** What the bar names where the screen has no header of its own. */
  title: string | null;
}) {
  const { colors } = useTheme();
  const local = useTopBarStyles();
  return (
    <View style={[local.topBar, local.narrowBar]}>
      <Pressable
        accessibilityLabel={isMenuOpen ? "Close the menu" : "Open the menu"}
        accessibilityRole="button"
        accessibilityState={{ expanded: isMenuOpen }}
        onPress={onMenu}
        style={({ pressed }) => [local.narrowIcon, (pressed || isMenuOpen) && local.topIconActive]}
      >
        <PhoneIcon color={colors.onGround} name="menu" size={20} />
      </Pressable>
      <View style={local.narrowTitleBox}>
        {realmCrest !== null && <CrestView crest={realmCrest} isDimmed={isRealmUnreachable} size={16} />}
        {header !== null ? (
          header.title
        ) : (
          <Text numberOfLines={1} style={local.narrowTitle}>
            {title}
          </Text>
        )}
      </View>
      <UpdateNotice />
      <View style={local.narrowActions}>
        {header?.actions}
        {details !== null && details.isPinned !== true && (
          <>
            {header !== null && <HeaderSeparator />}
            <QuestPanelButton isOpen={details.isOpen} onPress={details.onToggle} style={headerIconTarget} />
          </>
        )}
      </View>
    </View>
  );
}

/**
 * The quest panel's column. On a wide window it stands below the top bar, which spans the window, with no header of its
 * own (the top bar's icon hides it) and an `edge` strip the owner drags to widen it; on a narrow one it takes the
 * content's place, under a header with the close button.
 */
export function QuestColumn({
  children,
  edge,
  isWide,
  onClose,
  tabs,
  title,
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
  /** The panel's name in its top bar: Quest, or what another screen gave it. */
  title: string;
  /** The column's width on a wide window. */
  width: number;
}) {
  const local = useTopBarStyles();
  const islands = useIslandFrame();
  if (isWide)
    return (
      <View style={[local.questColumn, islands !== null && local.questColumnIsland, { width }]}>
        {edge}
        <View style={[local.questBody, islands?.island]}>
          {tabs}
          {children}
        </View>
      </View>
    );
  return (
    <View style={local.questColumnNarrow}>
      <View style={local.topBar}>
        {onClose !== null && (
          <Pressable
            accessibilityLabel="Hide quest panel"
            accessibilityRole="button"
            onPress={onClose}
            style={noDragRegion}
          >
            <Text style={local.questClose}>✕</Text>
          </Pressable>
        )}
        <Text style={[local.crumbText, local.crumbCurrent, onClose === null && local.crumbPinned]}>{title}</Text>
      </View>
      <View style={local.questBody}>{children}</View>
    </View>
  );
}
