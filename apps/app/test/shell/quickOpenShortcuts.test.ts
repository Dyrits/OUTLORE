import { describe, expect, it } from "vitest";
import {
  type QuickOpenShortcutId,
  quickOpenShortcutLabelOf,
  quickOpenShortcutOf,
  quickOpenSplitLabelOf,
  type ShortcutKeyEvent,
  type ShortcutPlatform,
} from "../../src/shell/quickOpen/quickOpenShortcuts";

const desktopMac: ShortcutPlatform = { isBrowser: false, isMac: true };
const desktopOther: ShortcutPlatform = { isBrowser: false, isMac: false };
const browserMac: ShortcutPlatform = { isBrowser: true, isMac: true };
const browserOther: ShortcutPlatform = { isBrowser: true, isMac: false };

const keyEvent = (overrides: Partial<ShortcutKeyEvent> = {}): ShortcutKeyEvent => ({
  altKey: false,
  code: "",
  ctrlKey: false,
  isComposing: false,
  key: "",
  metaKey: false,
  shiftKey: false,
  ...overrides,
});

const macChord = (key: string, code: string, isShifted = false): ShortcutKeyEvent =>
  keyEvent({ code, key, metaKey: true, shiftKey: isShifted });

const browserChord = (code: string, isShifted = false): ShortcutKeyEvent =>
  keyEvent({ altKey: true, code, key: "Dead", shiftKey: isShifted });

describe("matching Quick open shortcut chords", () => {
  it("opens Quick open for Command or Control with K on the desktop, and with T for a new pane", () => {
    expect(quickOpenShortcutOf(macChord("k", "KeyK"), desktopMac)).toBe("quick-open");
    expect(quickOpenShortcutOf(keyEvent({ code: "KeyK", ctrlKey: true, key: "k" }), desktopOther)).toBe("quick-open");
    expect(quickOpenShortcutOf(macChord("t", "KeyT"), desktopMac)).toBe("quick-open");
  });

  it("takes Option chords on the physical key in a plain browser, and still reads a Command K the browser hands over", () => {
    expect(quickOpenShortcutOf(browserChord("KeyK"), browserMac)).toBe("quick-open");
    expect(quickOpenShortcutOf(browserChord("KeyN", true), browserMac)).toBe("new-outpost-quest");
    expect(quickOpenShortcutOf(macChord("k", "KeyK"), browserMac)).toBe("quick-open");
    expect(quickOpenShortcutOf(browserChord("KeyT"), browserOther)).toBe("quick-open");
  });

  it("runs each action's chord and leaves an input method's keys and bare keys alone", () => {
    expect(quickOpenShortcutOf(macChord("n", "KeyN"), desktopMac)).toBe("new-quest");
    expect(quickOpenShortcutOf(macChord("n", "KeyN", true), desktopMac)).toBe("new-outpost-quest");
    expect(quickOpenShortcutOf(macChord("1", "Digit1"), desktopMac)).toBe("open-chronicle");
    expect(quickOpenShortcutOf(macChord("a", "KeyA", true), desktopMac)).toBe("open-archive");
    expect(quickOpenShortcutOf(macChord("l", "KeyL", true), desktopMac)).toBe("open-lore");
    expect(quickOpenShortcutOf(macChord(",", "Comma"), desktopMac)).toBe("open-workshop");
    expect(quickOpenShortcutOf(macChord("T", "KeyT", true), desktopMac)).toBe("reopen-pane");
    expect(quickOpenShortcutOf(browserChord("KeyT", true), browserOther)).toBe("reopen-pane");
    expect(quickOpenShortcutOf(keyEvent({ isComposing: true, key: "k", metaKey: true }), desktopMac)).toBeNull();
    expect(quickOpenShortcutOf(keyEvent({ key: "k" }), desktopMac)).toBeNull();
    // An Option chord in a plain browser matches on the physical key, although Option changes the character it types.
    expect(quickOpenShortcutOf(keyEvent({ altKey: true, code: "KeyK", key: "∆" }), browserMac)).toBe("quick-open");
  });

  it("labels each shortcut for the platform the owner reads", () => {
    const labels: ReadonlyArray<[QuickOpenShortcutId, ShortcutPlatform, string]> = [
      ["quick-open", desktopMac, "⌘K"],
      ["quick-open", desktopOther, "Ctrl+K"],
      ["quick-open", browserMac, "⌥K"],
      ["quick-open", browserOther, "Alt+K"],
      ["new-outpost-quest", desktopMac, "⇧⌘N"],
      ["new-outpost-quest", browserOther, "Alt+Shift+N"],
      ["open-workshop", desktopOther, "Ctrl+,"],
    ];
    for (const [id, platform, expected] of labels) expect(quickOpenShortcutLabelOf(id, platform)).toBe(expected);
  });

  it("labels the split key with Command on a Mac and Control elsewhere, in a browser too", () => {
    expect(quickOpenSplitLabelOf(desktopMac)).toBe("⌘Enter");
    expect(quickOpenSplitLabelOf(browserMac)).toBe("⌘Enter");
    expect(quickOpenSplitLabelOf(desktopOther)).toBe("Ctrl+Enter");
    expect(quickOpenSplitLabelOf(browserOther)).toBe("Ctrl+Enter");
  });
});
