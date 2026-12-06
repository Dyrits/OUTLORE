import { Platform } from "react-native";

/** What the Space handler reads of a key pressed on a checkbox element. */
type CheckboxKeyEvent = {
  readonly key: string;
  readonly preventDefault: () => void;
};

/** Handles Space on a web checkbox element, preventing page scroll and toggling once; other keys pass through. */
export const checkboxKeyDownOf = (onToggle: () => void) => (event: CheckboxKeyEvent) => {
  if (event.key !== " ") return;
  // react-native-web 0.21 renders accessibilityRole="checkbox" as a div whose Pressable ignores Space.
  event.preventDefault();
  onToggle();
};

/** The web key props that make a checkbox Pressable respond to Space; none on native. */
export const checkboxSpacePropsOf = (onToggle: () => void): object =>
  Platform.OS === "web" ? { onKeyDown: checkboxKeyDownOf(onToggle) } : {};

/** Exposes the selected row with a valid button state on web (`aria-current`) and native (`accessibilityState`). */
export const rowCurrentPropsOf = (isSelected: boolean): object =>
  Platform.OS === "web"
    ? { "aria-current": isSelected ? "true" : void 0 }
    : { accessibilityState: { selected: isSelected } };
