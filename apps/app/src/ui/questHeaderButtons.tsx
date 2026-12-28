import type { ReactNode } from "react";
import { Pressable, type StyleProp, View, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { AttentionMark } from "../crest/attentionMark";
import { emblemPaths } from "../foundation/emblems";
import { makeThemedStyles, useTheme } from "../foundation/theme";
import { tooltipOf } from "./pointer";

// The icons of a pane's header: New quest, the separator, the quest's panel, and the stage's panel buttons.

/** The frame of a header's drawing: a 24-unit box stroked in one color. */
export function HeaderIcon({ children, color }: { children: ReactNode; color: string }) {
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
      aria-expanded={isOpen}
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

/** The plus after a row of tabs, which starts something new. */
export function NewTabButton({
  isDisabled,
  label,
  onPress,
}: {
  isDisabled: boolean;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      {...tooltipOf(label)}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [local.panel, pressed && local.panelActive, isDisabled && local.panelDisabled]}
    >
      <HeaderIcon color={colors.textSecondary}>
        <Path d="M12 5v14M5 12h14" />
      </HeaderIcon>
    </Pressable>
  );
}

/**
 * Shows or hides the panel on the right: a window with its right side marked, pressed while the panel shows. While it is
 * hidden it carries a dot when something in it needs the owner.
 */
export function SidePanelButton({
  hasAttention = false,
  isShown,
  onPress,
}: {
  hasAttention?: boolean;
  isShown: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={isShown ? "Hide the panel" : hasAttention ? "Show the panel, needs you" : "Show the panel"}
      accessibilityRole="button"
      accessibilityState={{ expanded: isShown }}
      aria-expanded={isShown}
      onPress={onPress}
      style={({ pressed }) => [local.panel, pressed && local.panelActive]}
    >
      <HeaderIcon color={colors.textSecondary}>
        <Path d="M4 5h16v14H4z M14 5v14" />
      </HeaderIcon>
      {hasAttention && <AttentionMark place="small" />}
    </Pressable>
  );
}

/** Gives the panel the whole stage, or gives the channel its room back: two arrows pointing out, or in. */
export function ExpandPanelButton({ isExpanded, onPress }: { isExpanded: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={isExpanded ? "Shrink the panel" : "Expand the panel"}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [local.panel, pressed && local.panelActive]}
    >
      <HeaderIcon color={colors.textSecondary}>
        <Path d={isExpanded ? "M19 5l-5 5m0-6v6h6M5 19l5-5m-6 0h6v6" : "M14 10l5-5m-6 0h6v6M10 14l-5 5m0-6v6h6"} />
      </HeaderIcon>
    </Pressable>
  );
}

const useLocalStyles = makeThemedStyles((colors, { radii }) => ({
  panel: { alignItems: "center", borderRadius: radii.sm, height: 28, justifyContent: "center", width: 28 },
  panelActive: { backgroundColor: colors.controlActive },
  panelDisabled: { opacity: 0.5 },
  separator: { alignSelf: "stretch", backgroundColor: colors.edge, marginVertical: 4, width: 1 },
}));
