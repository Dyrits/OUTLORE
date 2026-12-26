import { useEffect } from "react";
import { Platform } from "react-native";

/** The roles react-native-web 0.21 draws as a `div`, which its Pressable presses on Enter but not on Space. */
const spaceRoles: ReadonlySet<string> = new Set(["checkbox", "menuitem", "menuitemcheckbox", "radio", "switch", "tab"]);

/** What is read of a key press to tell whether it is meant for the focused widget. */
type WidgetKey = {
  readonly defaultPrevented: boolean;
  readonly key: string;
  readonly role: string | null;
  readonly tag: string;
};

/** Whether the key is a Space that should press the focused widget, nothing nearer having taken it. */
export const isWidgetSpace = ({ defaultPrevented, key, role, tag }: WidgetKey): boolean =>
  key === " " && !defaultPrevented && tag === "DIV" && role !== null && spaceRoles.has(role);

/** Gives Space its press on every web widget of the window that would ignore it; none elsewhere. */
export function useWidgetSpace() {
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKeyDown = (event: KeyboardEvent) => {
      const { target } = event;
      if (!(target instanceof HTMLElement)) return;
      const press = {
        defaultPrevented: event.defaultPrevented,
        key: event.key,
        role: target.getAttribute("role"),
        tag: target.tagName,
      };
      if (!isWidgetSpace(press)) return;
      // Space would otherwise scroll the page.
      event.preventDefault();
      if (!event.repeat) target.click();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}
