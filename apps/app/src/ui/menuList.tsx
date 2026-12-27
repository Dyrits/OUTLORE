import { Platform, Pressable, ScrollView, type StyleProp, Text, type ViewStyle } from "react-native";
import type { StateTones } from "../foundation/deriveTokens";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles } from "../foundation/theme";
import { StateMark } from "./stateMarks";
import { useMenuKeys } from "./useMenuKeys";

/**
 * A `Menu`'s open list, drawn only while it is open: its first option takes the focus, and the arrows move among the
 * options.
 */
export function MenuList<T extends string | null>({
  accessibilityLabel,
  isTitle,
  options,
  value,
  label,
  state,
  onPick,
  style,
}: {
  accessibilityLabel: string;
  /** Whether the menu is a title's, whose chosen option is rounded as the title is. */
  isTitle: boolean;
  options: ReadonlyArray<T>;
  value: T;
  label: (option: T) => string;
  /** An option's state, shown as a dot before its name. */
  state?: (option: T) => keyof StateTones | undefined;
  onPick: (option: T) => void;
  style: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const entryRef = useMenuKeys({ takesFocus: false });
  return (
    <ScrollView accessibilityLabel={accessibilityLabel} accessibilityRole="menu" style={style}>
      {options.map((option, index) => (
        <Pressable
          accessibilityRole="menuitem"
          accessibilityState={{ selected: option === value }}
          aria-current={option === value}
          key={String(option)}
          onPress={() => onPick(option)}
          ref={entryRef(index)}
          style={({ pressed }) => [
            styles.menuItem,
            pressed && local.itemHovered,
            option === value && styles.menuItemSelected,
            isTitle && option === value && local.titleHighlight,
          ]}
        >
          {state?.(option) !== undefined && <StateMark state={state(option) ?? "Fresh"} />}
          <Text numberOfLines={1} style={[styles.menuItemText, option === value && styles.chipTextSelected]}>
            {label(option)}
          </Text>
          {option === value && <Text style={styles.menuTick}>✓</Text>}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const useLocalStyles = makeThemedStyles((colors, { radii }) => ({
  itemHovered: { backgroundColor: colors.controlHover },
  titleHighlight: { borderRadius: radii.lg, ...(Platform.OS === "web" && { cornerShape: "squircle" }) },
}));
