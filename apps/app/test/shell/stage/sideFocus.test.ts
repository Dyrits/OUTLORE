import { act, createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useEscapeShrink, useFocusBackOnClose, useFocusKeptOnChange } from "../../../src/shell/stage/sideFocus";
import { fakeFocusPage, typedIn } from "../../fixtures/focusPage";
import { createStandInRoot } from "../../fixtures/standInRoot";

// The keyboard around the panel on the right (realm-workspaces, CHG-1088): Escape ends its Expand, through a listener on the
// document in the bubble phase that takes only an Escape no input, terminal, menu, dialog or earlier handler owns, and
// the focus that the panel takes away goes back to the stage.

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function EscapeProbe({ isActive, onEscape }: { readonly isActive: boolean; readonly onEscape: () => void }) {
  useEscapeShrink(isActive, onEscape);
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

describe("the Escape that ends the panel's Expand", () => {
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

  it("does nothing while a menu or a dialog is open over the stage, wherever the key was typed", () => {
    const listener = mountListener(true);
    // Typed inside the dialog, and typed outside while one is still drawn.
    expect(listener.pressEscape(typedIn("dialog")).defaultPrevented).toBe(false);
    listener.document.querySelectorAll = (): readonly unknown[] => [{ getClientRects: () => [{}] }];
    expect(listener.pressEscape().defaultPrevented).toBe(false);
    expect(listener.taken).toEqual([]);
  });

  it("listens in the bubble phase, after any input or menu heard the key, and stops when the stage is parked", () => {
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

function FocusProbe({ isPanelOpen }: { readonly isPanelOpen: boolean }) {
  useFocusBackOnClose(isPanelOpen, "main");
  return null;
}

/** Opens a panel on a stand-in page with a frame in the middle and a control in the panel, then closes the panel. */
const closePanel = (focusOn: "nothing" | "hidden" | "elsewhere") => {
  const standIn = fakeFocusPage();
  cleanups.push(standIn.cleanup);
  const main = standIn.put("main");
  const other = standIn.put("other");
  const root = createStandInRoot();
  cleanups.unshift(root.unmount);
  root.render(createElement(FocusProbe, { isPanelOpen: true }));
  if (focusOn === "nothing") standIn.document.activeElement = standIn.document.body;
  if (focusOn === "elsewhere") other.focus();
  if (focusOn === "hidden") {
    other.focus();
    other.isDrawn = false;
  }
  act(() => {
    root.render(createElement(FocusProbe, { isPanelOpen: false }));
  });
  return { active: standIn.document.activeElement, main, other };
};

describe("the focus when the panel closes", () => {
  it("goes to the pane in the middle when it rests on nothing or on what the panel hid", () => {
    const fromNothing = closePanel("nothing");
    expect(fromNothing.active).toBe(fromNothing.main);
    const fromHidden = closePanel("hidden");
    expect(fromHidden.active).toBe(fromHidden.main);
  });

  it("stays where it is when it rests elsewhere on the page", () => {
    const { active, other } = closePanel("elsewhere");
    expect(active).toBe(other);
  });
});

function ChangeProbe({ view }: { readonly view: string }) {
  useFocusKeptOnChange(view, "stage-panel");
  return null;
}

/** Focuses a control in the stage or outside it, takes it away, then changes what the panel shows. */
const changeView = (focused: "stage-panel" | "sidebar") => {
  const standIn = fakeFocusPage();
  cleanups.push(standIn.cleanup);
  const panel = standIn.put("stage-panel");
  const control = standIn.put("control");
  const root = createStandInRoot();
  cleanups.unshift(root.unmount);
  root.render(createElement(ChangeProbe, { view: "list" }));
  control.focus();
  // The page's focusin, which says whether the focus was in the stage.
  standIn.press("focusin", typedIn(focused));
  control.isDrawn = false;
  act(() => {
    root.render(createElement(ChangeProbe, { view: "quest" }));
  });
  return { active: standIn.document.activeElement, control, panel };
};

describe("the focus when the panel changes what it shows", () => {
  it("goes to the panel when the control that had it in the stage is gone", () => {
    const { active, panel } = changeView("stage-panel");
    expect(active).toBe(panel);
  });

  it("is left alone when it was outside the stage", () => {
    const { active, control } = changeView("sidebar");
    expect(active).toBe(control);
  });
});
