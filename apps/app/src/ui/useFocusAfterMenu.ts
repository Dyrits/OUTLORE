import { type ComponentRef, useEffect, useRef } from "react";
import type { TextInput } from "react-native";

/**
 * The ref of a field that a menu's entry shows. The menu hands focus back to its button as it closes, a moment after
 * the field appears, so the field takes it after that.
 */
export function useFocusAfterMenu(isShown: boolean) {
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!isShown) return;
    const timer = setTimeout(() => field.current?.focus(), 80);
    return () => clearTimeout(timer);
  }, [isShown]);
  return field;
}
