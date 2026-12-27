import { type ComponentRef, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { type MenuPlacement, menuPlacementOf } from "./menuPlacement";

/** The narrowest an open list of actions is drawn. */
const listWidth = 180;

/** One thing the menu can do: its words, what pressing it runs and, for a switch, whether it is on. */
type MenuAction = { readonly isChecked?: boolean; readonly label: string; readonly onPress: () => void };

/**
 * A small "⋯" button that opens a list of actions below it (or above, near the window's foot); pressing an action runs
 * it and closes the list. The list opens in its own layer, as `Menu` does, so a click outside closes it.
 */
export function ActionMenu({
  accessibilityLabel,
  actions,
  glyph = "⋯",
  isDisabled = false,
  buttonStyle,
  width = listWidth,
}: {
  accessibilityLabel: string;
  actions: MenuAction[];
  /** The button's mark; the three dots by default. */
  glyph?: string;
  /** Whether nothing can be done for now: the button stays, and opens nothing. */
  isDisabled?: boolean;
  /** Changes the button's size, such as a thumb's target on a phone. */
  buttonStyle?: StyleProp<ViewStyle>;
  /** The room the list is placed with; wider for long actions, so a list by the window's edge stays inside it. */
  width?: number;
}) {
  const { colors } = useTheme();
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
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        onPress={isOpen ? close : open}
        ref={button}
        style={({ pressed }) => [local.button, buttonStyle, (isOpen || pressed) && styles.menuButtonOpen]}
      >
        <Text style={local.dots}>{glyph}</Text>
      </Pressable>
      <Modal animationType="none" onRequestClose={close} transparent visible={isOpen}>
        <Pressable accessibilityLabel="Close the menu" onPress={close} style={StyleSheet.absoluteFill} />
        {placement !== null && (
          <View style={[styles.menuList, local.floating, placement]}>
            {actions.map((action) => (
              <Pressable
                accessibilityRole={action.isChecked === undefined ? "menuitem" : "checkbox"}
                {...(action.isChecked !== undefined && {
                  accessibilityState: { checked: action.isChecked },
                  "aria-checked": action.isChecked,
                })}
                key={action.label}
                onPress={() => {
                  close();
                  action.onPress();
                }}
                style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.controlHover }]}
              >
                <Text numberOfLines={1} style={styles.menuItemText}>
                  {action.isChecked === true ? `✓ ${action.label}` : action.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </Modal>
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
  floating: { position: "absolute", top: "auto" },
}));
