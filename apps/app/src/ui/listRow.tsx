import type { ReactNode } from "react";
import { Pressable, Text, View, type ViewStyle } from "react-native";
import { makeThemedStyles } from "../foundation/theme";
import { indentOf } from "./listRowRules";
import { isHovered } from "./pointer";

// The anatomy of a list row that carries buttons besides its own (audit P5, CHG-0985). The web draws every button role
// as a button element, which may hold no other, so the row's own button fills the row and the others are its siblings,
// laid over places the row keeps for them.

/** A row's second button: what it shows, what it is called, and what pressing it does. */
export type ListAction = {
  readonly children: ReactNode;
  readonly isDisabled?: boolean;
  readonly label: string;
  readonly onPress: () => void;
};

/** The fold place at a row's start; without `onToggle` it stays empty, so that the marks stay aligned. */
export type ListFold = { readonly isOpen: boolean; readonly onToggle: (() => void) | null };

/** One row of a list: pressing it opens what it names, its fold stands at the start and its action at the end. */
export function ListRow({
  action = null,
  children,
  depth = 0,
  fold = null,
  label,
  onPress,
}: {
  readonly action?: ListAction | null;
  /** The row's mark, title and meta, in the order they are drawn. */
  readonly children?: ReactNode;
  readonly depth?: number;
  /** Null for a row with no fold place at all, which moves its mark to the start. */
  readonly fold?: ListFold | null;
  readonly label: string;
  readonly onPress: () => void;
}) {
  const local = useLocalStyles();
  const indent = { paddingLeft: indentOf(depth) };
  const onToggle = fold?.onToggle ?? null;
  const isOpen = fold?.isOpen === true;
  return (
    <View>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={onPress}
        style={(state) => [local.row, indent, (state.pressed || isHovered(state)) && local.rowHovered]}
      >
        {fold === null ? null : <View style={local.fold} />}
        {children}
        {action === null ? null : <View style={[local.action, local.actionAtEnd]} />}
      </Pressable>
      {onToggle === null && action === null ? null : (
        // Laid out as the row is, so each button stands where the row keeps its place; only the buttons take presses.
        <View style={[local.overlay, indent]}>
          {onToggle === null ? null : (
            <Pressable
              accessibilityLabel={`${isOpen ? "Collapse" : "Expand"} ${label}`}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              aria-expanded={isOpen}
              hitSlop={6}
              onPress={onToggle}
              style={local.fold}
            >
              <Text style={[local.foldMark, isOpen && local.foldMarkOpen]}>›</Text>
            </Pressable>
          )}
          {action === null ? null : (
            <Pressable
              accessibilityLabel={action.label}
              accessibilityRole="button"
              disabled={action.isDisabled}
              hitSlop={6}
              onPress={action.onPress}
              style={[local.action, local.actionAtEnd]}
            >
              {action.children}
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

// What the row and the layer of its buttons share, so that the buttons are centred where the row keeps their places.
const frame = {
  alignItems: "center",
  borderBottomWidth: 1,
  flexDirection: "row",
  paddingRight: 8,
  paddingVertical: 6,
} satisfies ViewStyle;

// What compact rows change in that frame.
const closer = { minHeight: 30, paddingVertical: 3 } satisfies ViewStyle;

const useLocalStyles = makeThemedStyles((colors, { fonts, isCompact }) => ({
  action: { alignItems: "center", height: 18, justifyContent: "center", width: 18 },
  actionAtEnd: { marginLeft: "auto" },
  fold: { alignItems: "center", height: 20, justifyContent: "center", width: 14 },
  foldMark: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: 16, lineHeight: 18 },
  foldMarkOpen: { transform: [{ rotate: "90deg" }] },
  overlay: {
    ...frame,
    ...(isCompact && closer),
    borderBottomColor: "transparent",
    bottom: 0,
    left: 0,
    pointerEvents: "box-none",
    position: "absolute",
    right: 0,
    top: 0,
  },
  row: { ...frame, borderBottomColor: colors.border, gap: 12, minHeight: 36, ...(isCompact && closer) },
  rowHovered: { backgroundColor: colors.controlHover },
}));
