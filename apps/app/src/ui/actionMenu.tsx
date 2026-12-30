import { type ComponentRef, type ReactNode, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  type StyleProp,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { Backdrop } from "./backdrop";
import { type MenuPlacement, menuPlacementOf } from "./menuPlacement";
import { isHovered, tooltipOf } from "./pointer";
import { useMenuKeys } from "./useMenuKeys";

/** The narrowest an open list of actions is drawn. */
const listWidth = 180;

/** What makes a switch in a list read as one: the web's menus take a checkable item, which React Native does not name. */
const checkableOf = (isChecked: boolean): object => ({
  accessibilityState: { checked: isChecked },
  "aria-checked": isChecked,
  ...(Platform.OS === "web" && { role: "menuitemcheckbox" }),
});

/** One thing the menu can do: its words, what pressing it runs and, for a switch, whether it is on. */
export type MenuAction = {
  readonly isChecked?: boolean;
  /** Tells apart two actions with the same words. */
  readonly key?: string;
  readonly label: string;
  /** A drawing before the words. */
  readonly mark?: ReactNode;
  readonly onPress: () => void;
  /** Whether a line sets it apart from the actions above. */
  readonly startsGroup?: boolean;
};

/**
 * A small "⋯" button that opens a list of actions below it (or above, near the window's foot); pressing an action runs
 * it and closes the list. The list opens in its own layer, as `Menu` does, so a click outside closes it.
 */
export function ActionMenu({
  accessibilityLabel,
  actions,
  glyph = "⋯",
  mark,
  isDisabled = false,
  buttonStyle,
  hasTooltip = false,
  width = listWidth,
}: {
  accessibilityLabel: string;
  actions: MenuAction[];
  /** The button's mark; the three dots by default. */
  glyph?: string;
  /** A drawing in place of the glyph. */
  mark?: ReactNode;
  /** Whether nothing can be done for now: the button stays, and opens nothing. */
  isDisabled?: boolean;
  /** Changes the button's size, such as a thumb's target on a phone. */
  buttonStyle?: StyleProp<ViewStyle>;
  /** Whether a button drawn with no words says its name on hover. */
  hasTooltip?: boolean;
  /** The room the list is placed with; wider for long actions, so a list by the window's edge stays inside it. */
  width?: number;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);
  const button = useRef<ComponentRef<typeof View>>(null);
  const window = useWindowDimensions();
  const isOpen = placement !== null;
  const close = () => setPlacement(null);
  const open = () =>
    button.current?.measureInWindow((x, y, buttonWidth, height) =>
      setPlacement(menuPlacementOf({ height, width: buttonWidth, x, y }, window, width)),
    );
  return (
    <View style={styles.menu}>
      <Pressable
        {...(hasTooltip ? tooltipOf(accessibilityLabel) : {})}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        onPress={isOpen ? close : open}
        ref={button}
        style={({ pressed }) => [local.button, buttonStyle, (isOpen || pressed) && styles.menuButtonOpen]}
      >
        {mark ?? <Text style={local.dots}>{glyph}</Text>}
      </Pressable>
      <Modal
        accessibilityLabel={accessibilityLabel}
        animationType="none"
        onRequestClose={close}
        transparent
        visible={isOpen}
      >
        <Backdrop label="Close the menu" onPress={close} />
        {placement !== null && (
          <ActionList
            accessibilityLabel={accessibilityLabel}
            actions={actions}
            onClose={close}
            style={[styles.menuList, local.floating, placement]}
          />
        )}
      </Modal>
    </View>
  );
}

/** The open list, drawn only while it is: its first action takes the focus, and the arrows move among them. */
export function ActionList({
  accessibilityLabel,
  actions,
  onClose,
  style,
}: {
  accessibilityLabel: string;
  actions: MenuAction[];
  onClose: () => void;
  style: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const local = useLocalStyles();
  const entryRef = useMenuKeys({ takesFocus: false });
  return (
    <View accessibilityLabel={accessibilityLabel} accessibilityRole="menu" style={style}>
      {/* The list scrolls within the room it was placed with: an entry for each Outpost or Realm can be many. */}
      <ScrollView style={local.entries}>
        {actions.map((action, index) => (
          <Pressable
            accessibilityRole={action.isChecked === undefined ? "menuitem" : "checkbox"}
            {...(action.isChecked !== undefined && checkableOf(action.isChecked))}
            key={action.key ?? action.label}
            onPress={() => {
              onClose();
              action.onPress();
            }}
            ref={entryRef(index)}
            style={(state) => [
              styles.menuItem,
              action.mark !== undefined && local.marked,
              action.startsGroup === true && local.group,
              (state.pressed || isHovered(state)) && { backgroundColor: colors.controlHover },
            ]}
          >
            {action.mark}
            <Text numberOfLines={1} style={styles.menuItemText}>
              {action.isChecked === true ? `✓ ${action.label}` : action.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  button: {
    alignItems: "center",
    borderRadius: radii.md,
    height: 30,
    justifyContent: "center",
    width: 34,
  },
  dots: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "700" },
  // See `Menu`: `auto` and not an undefined `top`, so a list placed above its button is not pushed out of the window.
  // Its own height, up to the room left: the web's scroller would else take none inside a box with no height.
  entries: { flexBasis: "auto", flexGrow: 0, flexShrink: 1 },
  floating: { position: "absolute", top: "auto" },
  group: { borderTopColor: colors.border, borderTopWidth: 1 },
  marked: { gap: 10, justifyContent: "flex-start" },
}));
