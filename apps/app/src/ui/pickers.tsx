import { type ComponentRef, useRef, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { StateTones } from "../foundation/deriveTokens";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, outlineOf, roundOf, useTheme } from "../foundation/theme";
import { FoldChevron } from "./foldChevron";
import { type MenuPlacement, menuPlacementOf } from "./menuPlacement";
import { radioGroupKeysOf, radioTabStopOf } from "./radioKeys";
import { StateMark } from "./stateMarks";

/** Past this many options, a choice is a drop-down field rather than a segmented control. */
const segmentedLimit = 3;

/** An open list's narrowest width; a drop-down field's list is as wide as the field. */
const listWidth = 200;

/**
 * One choice among options: a segmented control for a few short ones, a drop-down field past that, so a form never
 * shows a row of chips (art direction of 2026-11-08).
 */
export function Choice<T extends string | null>({
  accessibilityLabel,
  options,
  value,
  label,
  onChange,
  isStretched = false,
  isSegmented = false,
  isDisabled = false,
}: {
  accessibilityLabel?: string;
  options: ReadonlyArray<T>;
  value: T;
  label: (option: T) => string;
  onChange: (option: T) => void;
  /** Whether a segmented control takes the whole width, its options sharing it. */
  isStretched?: boolean;
  /** Whether the options stay a segmented control however many they are, as a page's filter does. */
  isSegmented?: boolean;
  isDisabled?: boolean;
}) {
  const local = useLocalStyles();
  if (options.length > segmentedLimit && !isSegmented) {
    return (
      <Menu
        accessibilityLabel={accessibilityLabel ?? "Choice"}
        isDisabled={isDisabled}
        isField
        label={label}
        onChange={onChange}
        options={options}
        value={value}
      />
    );
  }
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="radiogroup"
      style={[local.segmented, isStretched && local.segmentedStretched]}
      {...radioGroupKeysOf(options, onChange, isDisabled)}
    >
      {options.map((option, index) => {
        const isSelected = option === value;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected, disabled: isDisabled }}
            aria-checked={isSelected}
            disabled={isDisabled}
            key={String(option)}
            onPress={() => onChange(option)}
            style={[local.segment, isStretched && local.segmentStretched, isSelected && local.segmentSelected]}
            // A disabled radio keeps its own place outside the tab order.
            {...(isDisabled ? {} : radioTabStopOf(index, options.indexOf(value)))}
          >
            <Text numberOfLines={1} style={[local.segmentText, isSelected && local.segmentTextSelected]}>
              {label(option)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * One choice among options that opens its list below it: a compact underlined word, as in a composer's pickers, or
 * with `isField` a full drop-down field, as in a form.
 */
export function Menu<T extends string | null>({
  accessibilityLabel,
  isDisabled = false,
  isField = false,
  isTitle = false,
  options,
  value,
  label,
  state,
  onChange,
}: {
  accessibilityLabel: string;
  isDisabled?: boolean;
  isField?: boolean;
  isTitle?: boolean;
  options: ReadonlyArray<T>;
  value: T;
  label: (option: T) => string;
  /** An option's state, shown as a dot before its name in the open list. */
  state?: (option: T) => keyof StateTones | undefined;
  onChange: (option: T) => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const local = useLocalStyles();
  // Where the open list stands in the window, or null while closed.
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);
  const button = useRef<ComponentRef<typeof View>>(null);
  const window = useWindowDimensions();
  const isOpen = placement !== null;
  const close = () => setPlacement(null);
  const open = () =>
    button.current?.measureInWindow((x, y, width, height) =>
      setPlacement(menuPlacementOf({ height, width, x, y }, window, listWidth)),
    );
  return (
    <View
      style={[
        styles.menu,
        !isField && !isTitle && styles.menuShrinks,
        isField && local.fieldWrap,
        isTitle && local.titleWrap,
      ]}
    >
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, expanded: isOpen }}
        disabled={isDisabled}
        onPress={isOpen ? close : open}
        ref={button}
        style={[
          isField ? local.field : styles.menuButton,
          isTitle && local.titleButton,
          isOpen && styles.menuButtonOpen,
          isTitle && isOpen && local.titleHighlight,
        ]}
      >
        <Text
          numberOfLines={1}
          style={isField ? local.fieldText : isTitle ? [styles.paneTitle, local.titleText] : local.compactText}
        >
          {label(value)}
        </Text>
        {isTitle ? (
          <FoldChevron color={colors.textSecondary} isOpen size={16} />
        ) : (
          <Text style={styles.menuCaret}>⌄</Text>
        )}
      </Pressable>
      {/* The list opens in its own layer over the whole window, so nothing drawn later covers it, a click
          outside closes it, and only one menu is open at a time. */}
      <Modal animationType="none" onRequestClose={close} transparent visible={isOpen}>
        <Pressable accessibilityLabel="Close the menu" onPress={close} style={StyleSheet.absoluteFill} />
        {placement !== null && (
          <ScrollView style={[styles.menuList, local.floating, placement]}>
            {options.map((option) => (
              <Pressable
                accessibilityRole="menuitem"
                accessibilityState={{ selected: option === value }}
                key={String(option)}
                onPress={() => {
                  onChange(option);
                  close();
                }}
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
        )}
      </Modal>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    compactText: {
      borderBottomWidth: 1.5,
      borderColor: colors.textDim,
      borderStyle: "dashed",
      color: colors.text,
      flexShrink: 1,
      fontFamily: fonts.sans,
      fontSize: fontSizes.md,
      fontWeight: "500",
    },
    field: {
      ...outline,
      ...roundOf(radii),
      alignItems: "center",
      backgroundColor: colors.control,
      flexDirection: "row",
      gap: 8,
      justifyContent: "space-between",
      minWidth: 180,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    fieldText: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.md },
    fieldWrap: { alignSelf: "stretch", maxWidth: 420 },
    // The list's own place comes from its button's frame; the shared style's place below the button is dropped.
    // `auto` and not an undefined `top`: react-native-web skips an undefined value, so `top: 100%` stayed and a list
    // placed above its button (a composer at the window's foot) was pushed out of the window.
    floating: { position: "absolute", top: "auto" },
    itemHovered: { backgroundColor: colors.controlHover },
    segment: {
      alignItems: "center",
      borderRadius: radii.sm,
      flexShrink: 1,
      minWidth: 0,
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    // A track with the chosen option raised in it, as in the sidebar's switch.
    segmented: {
      alignSelf: "flex-start",
      backgroundColor: colors.controlActive,
      borderRadius: radii.md,
      flexDirection: "row",
      flexShrink: 1,
      gap: 2,
      maxWidth: "100%",
      padding: 2,
    },
    segmentedStretched: { alignSelf: "stretch" },
    segmentSelected: { backgroundColor: colors.surface, boxShadow: `0 0 0 1px ${colors.textMuted}` },
    segmentStretched: { flexGrow: 1, paddingHorizontal: 4 },
    segmentText: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "500" },
    segmentTextSelected: { color: colors.text, fontWeight: "600" },
    titleButton: { paddingHorizontal: 0, paddingVertical: 0 },
    titleHighlight: { borderRadius: radii.lg, ...(Platform.OS === "web" && { cornerShape: "squircle" }) },
    titleText: { flexShrink: 1 },
    titleWrap: { flexShrink: 1, minWidth: 0 },
  };
});
