import { act, createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useColumnEscape } from "../../src/shell/columns/useColumnFocus";
import { fakeFocusPage, typedIn } from "../fixtures/focusPage";
import { createStandInRoot } from "../fixtures/standInRoot";

// The listener that ends an Expand on Escape (realm-workspaces, task 63): it sits on the document in the bubble phase,
// and takes only an Escape that no input, terminal, menu, dialog or earlier handler owns (CHG-0957).

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function EscapeProbe({ isActive, onEscape }: { readonly isActive: boolean; readonly onEscape: () => void }) {
  useColumnEscape(isActive, onEscape);
  return null;
}

/** Mounts the listener on a stand-in page, counting each Escape it takes; `park` has it stop listening. */
const mountListener = (isActive: boolean) => {
  const standIn = fakeFocusPage();
  cleanups.push(standIn.cleanup);
  const taken: number[] = [];
  const root = createStandInRoot();
  // Before the page goes, the root unmounts and takes its listener off the document.
  cleanups.unshift(root.unmount);
  const render = (next: boolean) => {
    root.render(createElement(EscapeProbe, { isActive: next, onEscape: () => taken.push(1) }));
  };
  render(isActive);
  return {
    ...standIn,
    park: () => {
      act(() => {
        render(false);
      });
    },
    taken,
  };
};

describe("the Escape that ends an Expand", () => {
  it("takes an Escape that reaches it unhandled, and marks it taken", () => {
    const listener = mountListener(true);
    expect(listener.pressEscape().defaultPrevented).toBe(true);
    expect(listener.taken).toEqual([1]);
  });

  it("does nothing with an Escape an earlier handler took", () => {
    const listener = mountListener(true);
    expect(listener.pressEscape(null, true).defaultPrevented).toBe(true);
    expect(listener.taken).toEqual([]);
  });

  it("does nothing with another key", () => {
    const listener = mountListener(true);
    expect(listener.press("Enter").defaultPrevented).toBe(false);
    expect(listener.taken).toEqual([]);
  });

  it("does nothing with an Escape typed in an input, as a composer or a search field is", () => {
    const listener = mountListener(true);
    expect(listener.pressEscape(typedIn("textarea")).defaultPrevented).toBe(false);
    expect(listener.pressEscape(typedIn("input")).defaultPrevented).toBe(false);
    expect(listener.taken).toEqual([]);
  });

  it("does nothing with an Escape the terminal uses", () => {
    const listener = mountListener(true);
    expect(listener.pressEscape(typedIn("xterm")).defaultPrevented).toBe(false);
    expect(listener.taken).toEqual([]);
  });

  it("does nothing while a menu or a dialog is open over the columns, wherever the key was typed", () => {
    const listener = mountListener(true);
    // Typed inside the dialog, and typed outside while one is still drawn.
    expect(listener.pressEscape(typedIn("dialog")).defaultPrevented).toBe(false);
    listener.document.querySelectorAll = (): readonly unknown[] => [{ getClientRects: () => [{}] }];
    expect(listener.pressEscape().defaultPrevented).toBe(false);
    expect(listener.taken).toEqual([]);
  });

  it("listens in the bubble phase, after any input or menu heard the key, and stops when the columns are parked", () => {
    const listener = mountListener(true);
    expect(listener.captures).toEqual([false]);
    listener.park();
    expect(listener.listenerCount()).toBe(0);
    expect(listener.pressEscape().defaultPrevented).toBe(false);
    expect(listener.taken).toEqual([]);
  });

  it("listens only while it is active", () => {
    const listener = mountListener(false);
    expect(listener.captures).toEqual([]);
    expect(listener.pressEscape().defaultPrevented).toBe(false);
  });
});
