import type { ViewStyle } from "react-native";
import type { IslandFrame } from "./islands";
import { useIslandFrame } from "./islands";
import type { Palette } from "./palettes";
import type { SidebarSide } from "./sidebarPreferenceRules";
import { useTheme } from "./theme";

// The window's frame draws as floating islands on a canvas or as the flat frame, and every part of the window takes its
// look from one of two answers here, not from its own check for a layout (audit P3). The layout is decided once, in
// `frameRolesOf`; a part asks for its role by name.

/** The window's parts that look different in the two layouts, each with the style it takes in the layout now chosen. */
export type FrameRoles = {
  /** The opaque canvas of the page behind the app, or null in the flat layout. */
  readonly base: string | null;
  /** The body below the top bar: the room the islands stand in. */
  readonly body: ViewStyle;
  /** A column's surface: an island, or a bordered flat pane. */
  readonly columnSurface: ViewStyle;
  /** Where the Equal widths control lives: the top bar floats on the canvas, while a flat frame draws it above the columns. */
  readonly equalWidthsAt: "column" | "topBar";
  /** The row that holds the sidebar and the content. */
  readonly frame: ViewStyle;
  /** The gap between the islands, which is none in the flat layout. */
  readonly gap: number;
  /** The translucent glow over the canvas, or null where there is none. */
  readonly glow: string | null;
  /** The style of one island; nothing in the flat layout. */
  readonly island: ViewStyle;
  /** The background of a notch with `neighbours` panels beside it. */
  readonly notchFill: (neighbours: number) => ViewStyle;
  /** What a pressed notch looks like. */
  readonly notchPressed: ViewStyle;
  /** The sidebar overlay's panel, open or away, standing on the window's `side`. */
  readonly overlayOf: (input: { readonly isOpen: boolean; readonly side: SidebarSide }) => ViewStyle;
  /** The content's panel: the island it is, nothing where the panes are the islands, or a divider in the flat frame. */
  readonly panelOf: (input: { readonly hasLeftRail: boolean; readonly isPaneRow: boolean }) => ViewStyle;
  /** The quest column's own edge. */
  readonly questColumn: ViewStyle;
  /** The top bar: lying on the canvas, or the bar of the flat frame. */
  readonly topBar: ViewStyle;
  /** What an active top bar icon is drawn with: a color the canvas does not hide. */
  readonly topIconActive: ViewStyle;
  /** The window itself. */
  readonly window: ViewStyle;
};

const none: ViewStyle = {};

const flatRolesOf = (colors: Palette): FrameRoles => ({
  base: null,
  body: none,
  columnSurface: { backgroundColor: colors.page, borderColor: colors.edge, borderWidth: 1, overflow: "hidden" },
  equalWidthsAt: "column",
  frame: none,
  gap: 0,
  glow: null,
  island: none,
  notchFill: () => ({ backgroundColor: colors.sidebar }),
  notchPressed: { backgroundColor: colors.controlActive },
  overlayOf: ({ isOpen }) => (isOpen ? { boxShadow: "0 0 24px rgba(0, 0, 0, 0.28)" } : none),
  panelOf: ({ hasLeftRail }) => (hasLeftRail ? { borderColor: colors.edge, borderLeftWidth: 1 } : none),
  questColumn: none,
  topBar: none,
  topIconActive: { backgroundColor: colors.ground },
  window: none,
});

const islandRolesOf = (frame: IslandFrame, colors: Palette): FrameRoles => {
  const { gap, island } = frame;
  return {
    base: frame.base,
    body: { gap, paddingBottom: gap, paddingHorizontal: gap },
    columnSurface: island,
    equalWidthsAt: "topBar",
    frame: { backgroundColor: "transparent", gap, overflow: "visible" },
    gap,
    glow: frame.glow,
    island,
    notchFill: frame.gapOf,
    notchPressed: { opacity: 0.7 },
    overlayOf: ({ side }) => ({
      backgroundColor: "transparent",
      borderLeftWidth: 0,
      borderRightWidth: 0,
      bottom: gap,
      ...(side === "left" ? { left: gap } : { right: gap }),
    }),
    // The panes are the islands, so the panel is nothing and the shadows are not cut.
    panelOf: ({ isPaneRow }) => (isPaneRow ? { backgroundColor: "transparent", overflow: "visible" } : island),
    questColumn: { borderLeftWidth: 0 },
    topBar: { backgroundColor: "transparent", borderBottomWidth: 0 },
    topIconActive: { backgroundColor: colors.controlActive },
    window: { backgroundColor: "transparent" },
  };
};

/** The roles of the frame the owner's layout draws: the Islands frame, or the flat one when there is none. */
export const frameRolesOf = (frame: IslandFrame | null, colors: Palette): FrameRoles =>
  frame === null ? flatRolesOf(colors) : islandRolesOf(frame, colors);

/** The roles of the window's frame in the layout now chosen; the component draws again when the owner changes it. */
export function useFrameRoles(): FrameRoles {
  const frame = useIslandFrame();
  const { colors } = useTheme();
  return frameRolesOf(frame, colors);
}
