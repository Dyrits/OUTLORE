import { Platform } from "react-native";
import type { QuickOpenActionId } from "./quickOpenActions";

// The shortcuts of Quick open and its actions (realm-workspaces, Quick open; owner default D3, 2026-12-02).
// The desktop app takes the agreed Command or Control chords. A plain browser captures several of them for its own tabs
// and windows before the page sees them, so there each chord is made with Option (Alt) instead, matched on the physical
// key because Option changes the character a letter types.

/** What a shortcut does: opens Quick open, or runs one of its actions. */
export type QuickOpenShortcutId = "quick-open" | QuickOpenActionId;

/** Where the shortcuts are read: whether in a plain browser, and whether on a Mac. */
export type ShortcutPlatform = { readonly isBrowser: boolean; readonly isMac: boolean };

/** The parts of a keyboard event the shortcuts read. */
export type ShortcutKeyEvent = {
  readonly altKey: boolean;
  readonly code: string;
  readonly ctrlKey: boolean;
  readonly isComposing: boolean;
  readonly key: string;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
};

type Chord = {
  /** The physical key, for a plain browser. */
  readonly code: string;
  /** The key as typed, for the desktop app, so a layout that moves a letter still finds it. */
  readonly key: string;
  readonly isShifted: boolean;
  /** The key as shown. */
  readonly label: string;
};

const chords = {
  "new-outpost-quest": { code: "KeyN", isShifted: true, key: "n", label: "N" },
  "new-quest": { code: "KeyN", isShifted: false, key: "n", label: "N" },
  "open-archive": { code: "KeyA", isShifted: true, key: "a", label: "A" },
  "open-chronicle": { code: "Digit1", isShifted: false, key: "1", label: "1" },
  "open-lore": { code: "KeyL", isShifted: true, key: "l", label: "L" },
  "open-workshop": { code: "Comma", isShifted: false, key: ",", label: "," },
  // A new pane starts from Quick open too: it is where the owner chooses what the pane holds.
  "quick-open": { code: "KeyK", isShifted: false, key: "k", label: "K" },
  "reopen-pane": { code: "KeyT", isShifted: true, key: "t", label: "T" },
} as const satisfies Record<QuickOpenShortcutId, Chord>;

/** ⌘T opens a new pane, which for now is Quick open as well; the Option variant is the same in a browser. */
const newPaneChord = { code: "KeyT", isShifted: false, key: "t", label: "T" } as const satisfies Chord;

const shortcutIds = Object.keys(chords) as ReadonlyArray<QuickOpenShortcutId>;

const isChordPressed = (event: ShortcutKeyEvent, chord: Chord, platform: ShortcutPlatform): boolean => {
  if (event.shiftKey !== chord.isShifted) return false;
  if (platform.isBrowser) return event.altKey && !event.metaKey && !event.ctrlKey && event.code === chord.code;
  const isPrimary = platform.isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  return isPrimary && !event.altKey && event.key.toLowerCase() === chord.key;
};

/** The shortcut a key event makes, or null; an input method's keys and a plain browser's Command chords are left alone. */
export function quickOpenShortcutOf(event: ShortcutKeyEvent, platform: ShortcutPlatform): QuickOpenShortcutId | null {
  if (event.isComposing) return null;
  if (isChordPressed(event, newPaneChord, platform)) return "quick-open";
  for (const id of shortcutIds) {
    if (isChordPressed(event, chords[id], platform)) return id;
  }
  // A browser that does hand Command or Control with K to the page still opens Quick open.
  if (platform.isBrowser && !event.altKey && !event.shiftKey && (platform.isMac ? event.metaKey : event.ctrlKey)) {
    return event.key.toLowerCase() === "k" ? "quick-open" : null;
  }
  return null;
}

/** A shortcut as the owner reads it: "⇧⌘N" on a Mac, "Ctrl+Shift+N" elsewhere, with Option or Alt in a plain browser. */
export function quickOpenShortcutLabelOf(id: QuickOpenShortcutId, platform: ShortcutPlatform): string {
  const chord = chords[id];
  const modifier = platform.isBrowser ? (platform.isMac ? "⌥" : "Alt") : platform.isMac ? "⌘" : "Ctrl";
  if (platform.isMac) return `${chord.isShifted ? "⇧" : ""}${modifier}${chord.label}`;
  return `${modifier}+${chord.isShifted ? "Shift+" : ""}${chord.label}`;
}

/** The key that opens an errand in a split, which is Command or Control with Enter whether in the app or a browser. */
export function quickOpenSplitLabelOf(platform: ShortcutPlatform): string {
  return platform.isMac ? "⌘Enter" : "Ctrl+Enter";
}

/** Reads where the app runs: a plain browser takes the Option chords (D3) and a Mac shows the Command glyphs. */
export function shortcutPlatformOf(): ShortcutPlatform {
  const isBrowser = Platform.OS === "web" && typeof window !== "undefined" && window.outlore === undefined;
  const described =
    typeof navigator === "undefined" ? "" : `${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`.toLowerCase();
  return { isBrowser, isMac: described.includes("mac") };
}
