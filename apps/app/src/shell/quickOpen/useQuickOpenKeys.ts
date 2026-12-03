import type { MutableRefObject, RefObject } from "react";
import { type ElementRef, useEffect, useRef } from "react";
import { Platform, type TextInput, type View } from "react-native";
import {
  clampQuickOpenIndex,
  isQuickOpenRowTarget,
  isQuickOpenSearchTarget,
  nextQuickOpenIndex,
  quickOpenKeyActionOf,
  trappedFocusIndex,
} from "./quickOpenKeys";
import { offeredActionOf, type QuickOpenEntry, type QuickOpenInput } from "./quickOpenRules";
import { quickOpenShortcutOf, type shortcutPlatformOf } from "./quickOpenShortcuts";

const focusableSelector = 'a[href], button, input, textarea, select, [tabindex]:not([tabindex="-1"])';

/** What the window's key handler needs of the Quick open window around it. */
export type QuickOpenKeysInput = {
  /** The row the highlight is on, which Enter and a chord's action open. */
  readonly boundedIndex: number;
  /** The entries the window lists, which the keys move over. */
  readonly entries: ReadonlyArray<QuickOpenEntry>;
  /** What the window ranks its rows from, which also says what an action's chord offers whatever the field holds. */
  readonly input: QuickOpenInput;
  /** Whether the list is the Outposts to start a quest in, whose chooser ignores chords. */
  readonly isChoosingOutpost: boolean;
  readonly isVisible: boolean;
  readonly onClose: () => void;
  /** Opens the entry in a new split; while it is not given, the modifier key opens the entry as Enter does. */
  readonly onOpenInSplit: ((entry: QuickOpenEntry) => void) | undefined;
  readonly onSelect: (entry: QuickOpenEntry) => void;
  /** The platform the chords are named for, which the window also labels its rows with. */
  readonly platform: ReturnType<typeof shortcutPlatformOf>;
  /** Moves the highlight to a row, as the arrow keys do. */
  readonly setActiveIndex: (next: (current: number) => number) => void;
};

/** What the key handler keeps between keys: the focus trap's elements and the flags the row scroll reads. */
export type QuickOpenKeys = {
  readonly isKeyboardMove: MutableRefObject<boolean>;
  readonly isRowFocusMove: MutableRefObject<boolean>;
  readonly panel: RefObject<ElementRef<typeof View> | null>;
  readonly results: RefObject<ElementRef<typeof View> | null>;
  readonly searchInput: RefObject<ElementRef<typeof TextInput> | null>;
};

/**
 * Runs the Quick open window's keys: the arrows move the highlight, Enter opens the highlighted entry, Escape closes,
 * Tab stays inside the window, and an action's chord runs the action at once. Listened to on the web in the capture
 * phase so search field keys are seen before react-native-web stops propagation; Enter is scoped to the search input
 * so focused buttons and rows keep their own activation behavior.
 */
export function useQuickOpenKeys({
  boundedIndex,
  entries,
  input,
  isChoosingOutpost,
  isVisible,
  onClose,
  onOpenInSplit,
  onSelect,
  platform,
  setActiveIndex,
}: QuickOpenKeysInput): QuickOpenKeys {
  const panel = useRef<ElementRef<typeof View>>(null);
  const searchInput = useRef<ElementRef<typeof TextInput>>(null);
  const results = useRef<ElementRef<typeof View>>(null);
  const isKeyboardMove = useRef(false);
  const isRowFocusMove = useRef(false);
  useEffect(() => {
    if (!isVisible || Platform.OS !== "web" || typeof window === "undefined") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        const element = panel.current as unknown as HTMLElement | null;
        const focusables = Array.from(element?.querySelectorAll<HTMLElement>(focusableSelector) ?? []);
        const focused = focusables.indexOf(document.activeElement as HTMLElement);
        const target = trappedFocusIndex(focused, focusables.length, event.shiftKey);
        if (target === null) return;
        event.preventDefault();
        focusables[target]?.focus();
        return;
      }
      const action = quickOpenKeyActionOf(
        event,
        onOpenInSplit !== undefined,
        isQuickOpenSearchTarget(event.target, searchInput.current),
      );
      if (action !== null) {
        if (action === "close") {
          event.preventDefault();
          onClose();
          return;
        }
        if (action === "next" || action === "previous") {
          event.preventDefault();
          isKeyboardMove.current = true;
          isRowFocusMove.current = isQuickOpenRowTarget(event.target, results.current);
          setActiveIndex((current) =>
            nextQuickOpenIndex(
              clampQuickOpenIndex(current, entries.length),
              action === "next" ? 1 : -1,
              entries.length,
            ),
          );
          return;
        }
        const chosen = entries[boundedIndex];
        if (chosen === undefined) return;
        event.preventDefault();
        if (action === "openInSplit" && onOpenInSplit !== undefined) onOpenInSplit(chosen);
        else onSelect(chosen);
        return;
      }
      // An action's chord runs the action at once while the window is open, unless an Outpost is being chosen.
      const shortcut = quickOpenShortcutOf(event, platform);
      if (shortcut === null || shortcut === "quick-open" || isChoosingOutpost) return;
      const chosen = offeredActionOf(input, shortcut);
      if (chosen === null) return;
      event.preventDefault();
      onSelect(chosen);
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [
    boundedIndex,
    entries,
    input,
    isChoosingOutpost,
    isVisible,
    onClose,
    onOpenInSplit,
    onSelect,
    platform,
    setActiveIndex,
  ]);
  return { isKeyboardMove, isRowFocusMove, panel, results, searchInput };
}
