import { Platform } from "react-native";

/** Exposes the selected row with a valid button state on web (`aria-current`) and native (`accessibilityState`). */
export const rowCurrentPropsOf = (isSelected: boolean): object =>
  Platform.OS === "web"
    ? { "aria-current": isSelected ? "true" : void 0 }
    : { accessibilityState: { selected: isSelected } };
