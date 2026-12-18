import type { ReactNode } from "react";
import { Pressable, type StyleProp, View, type ViewStyle } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { emblemPaths } from "../foundation/emblems";
import { makeThemedStyles, useTheme } from "../foundation/theme";
import { errandIconPath } from "./composerIcons";
import { tooltipOf } from "./pointer";

// The icons at the right of a quest's header, after its title: Archive, Mark as done, a separator, the quest's panel.

function HeaderIcon({ children, color }: { children: ReactNode; color: string }) {
  return (
    <Svg
      fill="none"
      height={20}
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
      width={20}
    >
      {children}
    </Svg>
  );
}

/**
 * Marks the quest done, or takes the mark back: a checkbox, empty while the quest is open and ticked once it is done,
 * where it reads "Mark as not done".
 */
export function DoneButton({
  isDisabled = false,
  isDone,
  label = isDone ? "Mark as not done" : "Mark as done",
  onPress,
  style,
}: {
  isDisabled?: boolean;
  isDone: boolean;
  label?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const color = isDone ? colors.accentText : colors.textSecondary;
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ checked: isDone, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={style}
    >
      <HeaderIcon color={color}>
        <Rect height={16} rx={3} width={16} x={4} y={4} />
        {isDone && <Path d="M8.5 12.5l2.5 2.5 4.5-5.5" />}
      </HeaderIcon>
    </Pressable>
  );
}

/** Starts a new errand: the errand's branch with a small plus, as the notch that starts one. */
export function NewErrandButton({
  label = "New errand",
  onPress,
  style,
}: {
  label?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [local.panel, pressed && local.panelActive, style]}
    >
      <Svg
        fill="none"
        height={20}
        stroke={colors.textSecondary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.6}
        viewBox="0 0 20 20"
        width={20}
      >
        <Path d={errandIconPath} />
        <Path d="M15.5 13v5M13 15.5h5" />
      </Svg>
    </Pressable>
  );
}

/** Starts a new quest in the current outpost; greyed while one is starting. */
export function NewQuestButton({
  isDisabled = false,
  onPress,
  style,
}: {
  isDisabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      {...tooltipOf("New quest")}
      accessibilityLabel="New quest"
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [local.panel, pressed && local.panelActive, isDisabled && local.panelDisabled, style]}
    >
      <HeaderIcon color={colors.textSecondary}>
        {emblemPaths.sword.map((path) => (
          <Path d={path} key={path} />
        ))}
        <Path d="M6 2.5v6M3 5.5h6" />
      </HeaderIcon>
    </Pressable>
  );
}

/** A thin vertical line between groups of actions in the pane header. */
export function HeaderSeparator() {
  const local = useLocalStyles();
  return <View style={local.separator} />;
}

/**
 * Shows or hides the quest's panel in the right-hand column: the quest's sword, without the plus that starts a quest. It
 * keeps a fill while the column shows the quest's tab.
 */
export function QuestPanelButton({
  isOpen,
  onPress,
  style,
}: {
  isOpen: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={isOpen ? "Hide quest panel" : "Show quest panel"}
      accessibilityRole="button"
      accessibilityState={{ expanded: isOpen }}
      onPress={onPress}
      style={({ pressed }) => [local.panel, (pressed || isOpen) && local.panelActive, style]}
    >
      <HeaderIcon color={isOpen ? colors.accentText : colors.textSecondary}>
        {emblemPaths.sword.map((path) => (
          <Path d={path} key={path} />
        ))}
      </HeaderIcon>
    </Pressable>
  );
}

/**
 * Shows or hides a column panel (realm-workspaces, task 07): the mark of what it opens, a pressed fill while its column
 * shows, and a dot when work behind it needs the owner. The label says what a press does, Hide or Show; `nativeID`
 * names the button where it stands, so the column host can give it the focus.
 */
export function ColumnPanelButton({
  children,
  isShown,
  label,
  nativeID,
  needsOwner = false,
  onPress,
}: {
  /** The mark of the panel the button opens, such as the crossed swords of the quest list. */
  children: ReactNode;
  isShown: boolean;
  label: string;
  nativeID?: string | undefined;
  needsOwner?: boolean;
  onPress: () => void;
}) {
  const { colors, stateTones } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ expanded: isShown }}
      aria-expanded={isShown}
      nativeID={nativeID}
      onPress={onPress}
      style={({ pressed }) => [local.panel, (pressed || isShown) && local.panelActive]}
    >
      {children}
      {needsOwner && (
        <View
          accessibilityLabel="Needs you"
          style={[local.needsOwnerDot, { backgroundColor: stateTones.Attention.color, borderColor: colors.page }]}
        />
      )}
    </Pressable>
  );
}

/** Gives the pane the available width, shown as two outward arrows; `nativeID` names the button, so the focus can return to it. */
export function ExpandPaneButton({
  label = "Expand pane",
  nativeID,
  onPress,
}: {
  label?: string;
  nativeID?: string | undefined;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      nativeID={nativeID}
      onPress={onPress}
      style={({ pressed }) => [local.panel, pressed && local.panelActive]}
    >
      <HeaderIcon color={colors.textSecondary}>
        <Path d="M14 10l5-5m-6 0h6v6M10 14l-5 5m0-6v6h6" />
      </HeaderIcon>
    </Pressable>
  );
}

/** Ends an Expand and gives the other columns their room back, shown as two inward arrows. */
export function ShrinkPaneButton({
  label,
  nativeID,
  onPress,
}: {
  label: string;
  nativeID?: string | undefined;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      nativeID={nativeID}
      onPress={onPress}
      style={({ pressed }) => [local.panel, pressed && local.panelActive]}
    >
      <HeaderIcon color={colors.textSecondary}>
        <Path d="M19 5l-5 5m0-6v6h6M5 19l5-5m-6 0h6v6" />
      </HeaderIcon>
    </Pressable>
  );
}

/** Closes the column a pane is, shown as a cross. */
export function ClosePaneButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [local.panel, pressed && local.panelActive]}
    >
      <HeaderIcon color={colors.textSecondary}>
        <Path d="M6 6l12 12M18 6L6 18" />
      </HeaderIcon>
    </Pressable>
  );
}

/** Folds a pane toward its strip, shown as a bar and inward chevrons. */
export function FoldPaneButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ expanded: true }}
      onPress={onPress}
      style={({ pressed }) => [local.panel, pressed && local.panelActive]}
    >
      <HeaderIcon color={colors.textSecondary}>
        <Path d="M5 5v14m7-12-5 5 5 5m6-10-5 5 5 5" />
      </HeaderIcon>
    </Pressable>
  );
}

const useLocalStyles = makeThemedStyles((colors, { radii }) => ({
  needsOwnerDot: {
    borderColor: colors.page,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    height: 7,
    position: "absolute",
    right: 2,
    top: 2,
    width: 7,
  },
  panel: { alignItems: "center", borderRadius: radii.sm, height: 28, justifyContent: "center", width: 28 },
  panelActive: { backgroundColor: colors.controlActive },
  panelDisabled: { opacity: 0.5 },
  separator: { alignSelf: "stretch", backgroundColor: colors.edge, marginVertical: 4, width: 1 },
}));
