import { useCallback, useEffect, useRef } from "react";

type Entry = { readonly focus: () => void };

/** How far each arrow key moves along a menu. */
const menuSteps: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

/**
 * Gives a menu its keys: the first entry takes the focus as the menu opens, and Up and Down then move among the entries,
 * wrapping at the ends. A menu in a modal leaves that first focus to the modal, which must first note where the focus
 * was to give it back. The returned function gives the ref of the entry at an index.
 */
export function useMenuKeys({ takesFocus = true }: { takesFocus?: boolean } = {}) {
  const entries = useRef<Array<Entry | null>>([]);
  useEffect(() => {
    // The keys that opened the menu go on to choose from it.
    if (takesFocus) entries.current[0]?.focus();
    if (typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      const step = Object.hasOwn(menuSteps, event.key) ? menuSteps[event.key] : void 0;
      if (step === void 0) return;
      const drawn = entries.current.filter((entry) => entry !== null);
      const focused: unknown = document.activeElement;
      // Arrows typed outside this menu, or in another open one, are not its to take.
      const index = drawn.findIndex((entry) => Object.is(entry, focused));
      if (index < 0) return;
      event.preventDefault();
      // A step up from the first entry gives -1, which `at` reads as the last.
      drawn.at((index + step) % drawn.length)?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [takesFocus]);
  return useCallback(
    (index: number) => (entry: Entry | null) => {
      entries.current[index] = entry;
    },
    [],
  );
}
