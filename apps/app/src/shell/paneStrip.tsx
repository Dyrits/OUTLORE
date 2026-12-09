import type { MissionState, ThreadState } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Emblem, type EmblemName } from "../foundation/emblems";
import { useIslandFrame } from "../foundation/islands";
import { fontSizes, makeThemedStyles, stateLabels, useTheme } from "../foundation/theme";
import { ChipIcon } from "../ui/chips";
import { NewQuestIcon } from "../ui/questIcons";
import { ErrandMark, ErrandsMark, PlusMark, QuestsMark } from "./notchMarks";
import { notchWidth } from "./paneNotches";

/** The icon for a folded pane or a child navigation control. */
type NotchKind = "borderlands" | "errand" | "list" | "quest" | "outpost" | "ritual";

const emblems = {
  quest: "sword",
  ritual: "moon",
} as const satisfies Record<Exclude<NotchKind, "borderlands" | "errand" | "list" | "outpost">, EmblemName>;

/** A folded pane or a control for creating or browsing the children of a pane. */
export type NotchPart = {
  id: string;
  /** The notch starts a new object (an errand of the quest, a quest of the outpost): its icon carries a small "+". */
  isNew?: boolean;
  kind: NotchKind;
  /** What a list notch lists: crossed swords for quests, a line with three branches for errands. */
  listOf?: "quest" | "errand";
  onReveal: () => void;
  state: ThreadState | MissionState | null;
  title: string;
};

/** Places the edge controls and shows each title on hover or keyboard focus; each carries its id, so the column host can give it the focus (task 63). */
export function PaneNotches({
  gap = 0,
  isStraddling = false,
  parts,
  side,
}: {
  /** The space between two columns in the Islands layout: the right notches stand off the column's edge by it. */
  gap?: number;
  /** On the left edge of a column with a shown column before it: the notch sits across the line between the two. */
  isStraddling?: boolean;
  parts: ReadonlyArray<NotchPart>;
  side: "left" | "right";
}) {
  const { colors, stateTones } = useTheme();
  const local = useLocalStyles();
  // Several notches share one icon, so each says its name while the pointer or keyboard focus rests on it.
  const [shown, setShown] = useState<string | null>(null);
  // In the Islands layout a notch is a bite out of its island seen from the outside: it takes the background of the app
  // as the gap between islands shows it, and the island's hairline runs around it. The flat layout keeps the sidebar's color.
  const islands = useIslandFrame();
  const fill = islands === null ? { backgroundColor: colors.sidebar } : islands.gapOf(isStraddling ? 2 : 1);
  return (
    <View
      pointerEvents="box-none"
      style={[
        local.notches,
        side === "left"
          ? isStraddling
            ? { left: -(notchWidth + gap) / 2 }
            : local.atLeft
          : gap === 0
            ? local.atRight
            : { right: gap },
      ]}
    >
      {parts.map((part) => (
        <Pressable
          accessibilityLabel={part.isNew === true ? part.title : `Open ${part.title}`}
          accessibilityRole="button"
          key={part.id}
          nativeID={part.id}
          onBlur={() => setShown(null)}
          onFocus={() => setShown(part.id)}
          onHoverIn={() => setShown(part.id)}
          onHoverOut={() => setShown(null)}
          onPress={part.onReveal}
          style={({ pressed }) => [
            local.notch,
            side === "left" ? (isStraddling ? local.notchOnLine : local.notchLeft) : local.notchRight,
            fill,
            // The gap's image covers a background color, so a pressed notch in the Islands layout dims instead.
            pressed && (islands === null ? local.pressed : local.pressedOnIsland),
          ]}
        >
          {part.kind === "list" ? (
            part.listOf === "quest" ? (
              <QuestsMark />
            ) : (
              <ErrandsMark />
            )
          ) : part.isNew === true && part.kind === "quest" ? (
            <NewQuestIcon color={colors.textMuted} />
          ) : part.kind === "outpost" || part.kind === "borderlands" ? (
            <ChipIcon color={colors.textSecondary} kind={part.kind} size={16} />
          ) : part.kind === "errand" ? (
            <ErrandMark />
          ) : (
            <Emblem name={emblems[part.kind]} size={16} tint={colors.textSecondary} />
          )}
          {part.isNew === true && part.kind !== "quest" && <PlusMark />}
          {part.isNew !== true &&
            (part.state !== null ||
              part.kind === "outpost" ||
              part.kind === "borderlands" ||
              part.kind === "errand") && (
              // The dot's ring is the notch's own background, drawn as a view around the dot: a border could not hold an image.
              <View
                accessibilityLabel={part.state === null ? "No active status" : stateLabels[part.state]}
                style={[local.dotRing, fill]}
              >
                <View
                  style={[
                    local.dot,
                    { backgroundColor: part.state === null ? colors.textMuted : stateTones[part.state].color },
                  ]}
                />
              </View>
            )}
          {part.id === shown && part.title !== "" && (
            <View
              pointerEvents="none"
              style={[local.titleEdge, side === "left" ? local.titleAtLeft : local.titleAtRight]}
            >
              <View style={local.titleCard}>
                <Text numberOfLines={2} style={local.titleText}>
                  {part.title}
                </Text>
              </View>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}

/** A small text button in a pane’s header. */
export function PaneButton({ glyph, label, onPress }: { glyph: string; label: string; onPress: () => void }) {
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [local.button, pressed && local.pressed]}
    >
      <Text style={local.glyph}>{glyph}</Text>
    </Pressable>
  );
}

const useLocalStyles = makeThemedStyles((colors, { radii }) => ({
  atLeft: { left: 0 },
  atRight: { right: 0 },
  button: { alignItems: "center", borderRadius: radii.sm, height: 26, justifyContent: "center", width: 26 },
  dot: { borderRadius: radii.pill, flex: 1 },
  dotRing: {
    borderRadius: radii.pill,
    height: 10,
    padding: 1.5,
    position: "absolute",
    right: 1,
    top: 1,
    width: 10,
  },
  glyph: { color: colors.textSecondary, fontSize: fontSizes.lg },
  notch: {
    alignItems: "center",
    backgroundColor: colors.sidebar,
    borderColor: colors.edge,
    borderWidth: 1,
    height: 36,
    justifyContent: "center",
    width: notchWidth,
  },
  notches: { bottom: 0, gap: 6, justifyContent: "center", position: "absolute", top: 0, zIndex: 2 },
  notchLeft: { borderBottomRightRadius: radii.md, borderLeftWidth: 0, borderTopRightRadius: radii.md },
  notchOnLine: { borderRadius: radii.md },
  notchRight: { borderBottomLeftRadius: radii.md, borderRightWidth: 0, borderTopLeftRadius: radii.md },
  pressed: { backgroundColor: colors.controlActive },
  pressedOnIsland: { opacity: 0.7 },
  titleAtLeft: { left: "100%", marginLeft: 6 },
  titleAtRight: { marginRight: 6, right: "100%" },
  titleCard: {
    backgroundColor: colors.surface,
    borderColor: colors.edge,
    borderRadius: radii.md,
    borderWidth: 1,
    elevation: 4,
    maxWidth: 240,
    paddingHorizontal: 8,
    paddingVertical: 4,
    shadowColor: colors.shadow,
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  titleEdge: { bottom: 0, justifyContent: "center", position: "absolute", top: 0, zIndex: 3 },
  titleText: { color: colors.text, fontSize: fontSizes.sm },
}));
