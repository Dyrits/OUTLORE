import { act, createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { type FocusRequest, startFocus } from "../../src/shell/columns/columnFocus";
import {
  type ColumnFocusControls,
  type ColumnFocusInput,
  takeColumnFocus,
  useColumnFocus,
  useColumnFocusTarget,
} from "../../src/shell/columns/useColumnFocus";
import { fakeFocusPage } from "../fixtures/focusPage";
import { createStandInRoot } from "../fixtures/standInRoot";

// The page side of the columns' focus (realm-workspaces, task 63): when a gesture may move it, and where each gesture
// sends it. The page is a stand-in, with elements by id that take the focus while they are drawn.

const noop = () => {};
const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** A stand-in page for one test. */
const page = () => {
  const standIn = fakeFocusPage();
  cleanups.push(standIn.cleanup);
  return standIn;
};

describe("moving the focus for a gesture", () => {
  it("moves the focus to the first element when the control that had it went away", () => {
    const { document, put } = page();
    const notch = put("column-notch-channel");
    document.activeElement = null;
    expect(takeColumnFocus({ target: { notch: "column-notch-channel" } }, ["column-notch-channel"])).toBe(true);
    expect(document.activeElement).toBe(notch);
  });

  it("sees a control the gesture hid as gone, before the page has moved the focus on", () => {
    const { document, put } = page();
    const foldButton = put("fold-quest", false);
    const notch = put("column-notch-quest");
    document.activeElement = foldButton;
    takeColumnFocus({ target: { notch: "column-notch-quest" } }, ["column-notch-quest"]);
    expect(document.activeElement).toBe(notch);
  });

  it("moves the focus from the button that made the request, and from no other control that keeps it", () => {
    const { document, put } = page();
    const button = put("panel-errand");
    const notch = put("list:errands");
    const composer = put("composer");
    const request: FocusRequest = { originId: "panel-errand", target: { returnOf: "errand" } };
    document.activeElement = button;
    expect(takeColumnFocus(request, ["list:errands"])).toBe(true);
    expect(document.activeElement).toBe(notch);
    document.activeElement = composer;
    expect(takeColumnFocus(request, ["list:errands"])).toBe(false);
    expect(document.activeElement).toBe(composer);
  });

  it("leaves the focus on a control elsewhere that the gesture did not touch", () => {
    const { document, put } = page();
    const composer = put("composer");
    put("expand-quest");
    document.activeElement = composer;
    expect(takeColumnFocus({ target: { expand: "quest" } }, ["expand-quest"])).toBe(false);
    expect(document.activeElement).toBe(composer);
  });

  it("moves the focus wherever it rests when the request is forced, as Escape's is", () => {
    const { document, put } = page();
    const composer = put("composer");
    const expand = put("expand-quest");
    document.activeElement = composer;
    expect(takeColumnFocus({ isForced: true, target: { expand: "quest" } }, ["expand-quest"])).toBe(true);
    expect(document.activeElement).toBe(expand);
  });

  it("skips an element that is not on the page or cannot take the focus, to the next one", () => {
    const { document, put } = page();
    put("back-quest", false);
    const frame = put("column-quest");
    document.activeElement = null;
    expect(takeColumnFocus({ target: { notch: "none" } }, ["missing", "back-quest", "column-quest"])).toBe(true);
    expect(document.activeElement).toBe(frame);
  });

  it("takes nothing where there is no document, as on a phone", () => {
    Reflect.set(globalThis, "document", undefined);
    cleanups.push(() => Reflect.deleteProperty(globalThis, "document"));
    expect(takeColumnFocus({ target: { notch: "none" } }, ["missing"])).toBe(false);
  });
});

function FocusChild({
  focus,
  targetIds,
}: {
  readonly focus: FocusRequest | null;
  readonly targetIds: ReadonlyArray<string> | null;
}) {
  useColumnFocusTarget(focus, targetIds);
  return null;
}

function FocusProbeWithChild({
  onControls,
  read,
  targetIds,
}: {
  readonly onControls: (controls: ColumnFocusControls) => void;
  readonly read: () => ColumnFocusInput;
  readonly targetIds: ReadonlyArray<string> | null;
}) {
  const next = useColumnFocus(read());
  onControls(next);
  return createElement(FocusChild, { focus: next.focusFor("quest"), targetIds });
}

function FocusProbe({
  onControls,
  read,
}: {
  readonly onControls: (controls: ColumnFocusControls) => void;
  /** Reads what the columns show as each render does: the state a gesture changed is already in it. */
  readonly read: () => ColumnFocusInput;
}) {
  onControls(useColumnFocus(read()));
  return null;
}

/** Mounts the focus of a column host on a stand-in page; what the columns show is set as each commit would. */
const mountFocus = (initial: ColumnFocusInput) => {
  const root = createStandInRoot();
  cleanups.unshift(root.unmount);
  let input = initial;
  let controls: ColumnFocusControls | null = null;
  const current = (): ColumnFocusControls => {
    if (controls === null) throw new Error("The focus probe did not mount.");
    return controls;
  };
  const redraw = () => {
    act(() => {
      root.render(
        createElement(FocusProbe, {
          onControls: (given) => {
            controls = given;
          },
          read: () => input,
        }),
      );
    });
    return current();
  };
  redraw();
  return {
    controls: current,
    /** Draws the columns again with what was set, as a later commit would. */
    redraw,
    /** What the next commit shows, as a gesture's state change leaves the columns. */
    set: (next: ColumnFocusInput) => {
      input = next;
    },
  };
};

describe("the focus of the columns after a gesture", () => {
  const inputOf = (overrides: Partial<ColumnFocusInput>): ColumnFocusInput => ({
    expanded: null,
    isActive: true,
    notchIds: () => [],
    onEndExpand: noop,
    shown: ["channel", "quest"],
    ...overrides,
  });

  it("ends an Expand on Escape and sends the focus to the Expand button of the column that had all the room", () => {
    const standIn = page();
    const expand = standIn.put("expand-quest");
    const composer = standIn.put("composer");
    standIn.document.activeElement = composer;
    const ended: string[] = [];
    const host = mountFocus(inputOf({ expanded: "quest", onEndExpand: () => ended.push("quest"), shown: ["quest"] }));
    expect(standIn.pressEscape().defaultPrevented).toBe(true);
    expect(ended).toEqual(["quest"]);
    // Only the Expand was asked for: no column is handed its list, so an open quest stays open.
    expect(host.controls().focusFor("quest")).toBeNull();
    expect(host.controls().focusFor("errand")).toBeNull();
    expect(standIn.document.activeElement).toBe(expand);
  });

  it("ends an Expand from Shrink the same way, once the focus has left the Shrink button", () => {
    const standIn = page();
    const expand = standIn.put("expand-channel");
    standIn.document.activeElement = null;
    const ended: string[] = [];
    const host = mountFocus(
      inputOf({ expanded: "channel", onEndExpand: () => ended.push("channel"), shown: ["channel"] }),
    );
    act(() => {
      host.controls().endExpand();
    });
    expect(ended).toEqual(["channel"]);
    expect(standIn.document.activeElement).toBe(expand);
  });

  it("moves the focus to Expand when Shrink ends an Expand, even when another control held focus", () => {
    const standIn = page();
    const composer = standIn.put("composer");
    const expand = standIn.put("expand-errand");
    standIn.document.activeElement = composer;
    const host = mountFocus(inputOf({ expanded: "errand", shown: ["errand"] }));
    act(() => {
      host.controls().endExpand();
    });
    expect(standIn.document.activeElement).toBe(expand);
  });

  it("leaves an Escape alone while no column is expanded, and while the columns are parked with one expanded", () => {
    const standIn = page();
    standIn.put("expand-quest");
    const ended: number[] = [];
    const host = mountFocus(inputOf({}));
    expect(standIn.pressEscape().defaultPrevented).toBe(false);
    host.set(inputOf({ expanded: "quest", isActive: false, onEndExpand: () => ended.push(1), shown: ["quest"] }));
    host.redraw();
    expect(standIn.pressEscape().defaultPrevented).toBe(false);
    expect(ended).toEqual([]);
  });

  it("sends the focus after a fold to what brings the column back, among the notches shown once it is away", () => {
    const standIn = page();
    const notch = standIn.put("list:quests");
    standIn.document.activeElement = null;
    const host = mountFocus(inputOf({}));
    host.set(inputOf({ notchIds: () => ["new:quest", "list:quests"], shown: ["channel"] }));
    act(() => {
      host.controls().gesture({ target: { returnOf: "quest" } }, noop);
    });
    expect(standIn.document.activeElement).toBe(notch);
  });

  it("keeps a column request pending while its target is absent and clears it once the child focuses it", () => {
    const standIn = page();
    standIn.document.activeElement = null;
    const root = createStandInRoot();
    cleanups.unshift(root.unmount);
    let controls: ColumnFocusControls | null = null;
    const current = (): ColumnFocusControls => {
      if (controls === null) throw new Error("The focus probe did not mount.");
      return controls;
    };
    const read = () => inputOf({ shown: ["channel", "quest"] });
    const renderProbe = (targetIds: ReadonlyArray<string> | null) =>
      createElement(FocusProbeWithChild, {
        onControls: (next) => {
          controls = next;
        },
        read,
        targetIds,
      });
    act(() => {
      root.render(renderProbe(["back-quest"]));
    });
    act(() => {
      current().gesture({ target: { column: "quest", focus: startFocus } }, noop);
    });
    // Target element is not mounted yet, so the request stays pending even though the column is shown.
    expect(current().focusFor("quest")?.target).toEqual({ column: "quest", focus: startFocus });
    expect(current().focusFor("errand")).toBeNull();
    const back = standIn.put("back-quest");
    act(() => {
      root.render(renderProbe(["back-quest"]));
    });
    expect(standIn.document.activeElement).toBe(back);
    expect(current().focusFor("quest")).toBeNull();
  });

  it("does not refocus a settled column request if the child re-renders after focus moves away", () => {
    const standIn = page();
    const back = standIn.put("back-quest");
    standIn.document.activeElement = null;
    const root = createStandInRoot();
    cleanups.unshift(root.unmount);
    const settledRequest: FocusRequest = { target: { column: "quest", focus: startFocus } };
    act(() => {
      root.render(createElement(FocusChild, { focus: settledRequest, targetIds: ["back-quest"] }));
    });
    expect(standIn.document.activeElement).toBe(back);
    // User clicks the page background, then the child re-renders before the host clears the request.
    standIn.document.activeElement = null;
    act(() => {
      root.render(createElement(FocusChild, { focus: settledRequest, targetIds: ["back-quest"] }));
    });
    expect(standIn.document.activeElement).toBeNull();
  });
});
