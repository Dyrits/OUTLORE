import { describe, expect, it } from "vitest";
import { sidebarInputOf } from "../../src/shell/columns/columnHostRules";
import { createRailStore, type RailMemory, railWidthIn } from "../../src/shell/railStore";

// The store the window's frame and the column host share for the docked rail (realm-workspaces, review fix B).

const memoryOf = (kept: { hidden: boolean; width: number }, writes: string[] = []): RailMemory => ({
  readHidden: () => kept.hidden,
  readWidth: () => kept.width,
  rememberHidden: (isHidden) => {
    kept.hidden = isHidden;
    writes.push(`hidden:${isHidden}`);
  },
  rememberWidth: (width) => {
    kept.width = width;
    writes.push(`width:${width}`);
  },
});

describe("the rail's shared state", () => {
  it("starts from what the memory kept, read at first use", () => {
    const kept = { hidden: true, width: 320 };
    const store = createRailStore(memoryOf(kept));
    kept.hidden = false;
    expect(store.getState()).toEqual({ isHidden: false, width: 320 });
  });

  it("tells its listeners when the rail is hidden or shown, and keeps the choice, even as the first thing it does", () => {
    const writes: string[] = [];
    const store = createRailStore(memoryOf({ hidden: false, width: 288 }, writes));
    let heard = 0;
    const stop = store.subscribe(() => {
      heard += 1;
    });
    store.setHidden(true);
    expect(store.getState().isHidden).toBe(true);
    expect(heard).toBe(1);
    expect(writes).toEqual(["hidden:true"]);
    stop();
    store.setHidden(false);
    expect(heard).toBe(1);
  });

  it("follows a drag without keeping it, and keeps the width where the drag ends", () => {
    const writes: string[] = [];
    const store = createRailStore(memoryOf({ hidden: false, width: 288 }, writes));
    let heard = 0;
    store.subscribe(() => {
      heard += 1;
    });
    store.dragWidth(300);
    store.dragWidth(310);
    expect(store.getState().width).toBe(310);
    expect(heard).toBe(2);
    expect(writes).toEqual([]);
    store.keepWidth(310);
    expect(writes).toEqual(["width:310"]);
    // The width was already shown, so the end of the drag says nothing more.
    expect(heard).toBe(2);
  });

  it("keeps the same state object while nothing changed, which a subscribed component needs", () => {
    const store = createRailStore(memoryOf({ hidden: false, width: 288 }));
    const before = store.getState();
    store.dragWidth(288);
    store.setHidden(false);
    expect(store.getState()).toBe(before);
    store.setHidden(true);
    expect(store.getState()).not.toBe(before);
  });
});

describe("what the plan and the shell read of the sidebar", () => {
  it("holds the remembered width within a quarter of the window", () => {
    expect(railWidthIn({ isHidden: false, width: 500 }, 1600)).toBe(400);
    expect(railWidthIn({ isHidden: false, width: 288 }, 1600)).toBe(288);
  });

  it("is docked only in the docked mode with the rail shown, at the clamped width", () => {
    const rail = { isHidden: false, width: 500 };
    expect(sidebarInputOf({ mode: "docked", rail, windowWidth: 1600 })).toEqual({
      isSidebarShownDocked: true,
      sidebarWidth: 400,
    });
    expect(sidebarInputOf({ mode: "docked", rail: { ...rail, isHidden: true }, windowWidth: 1600 })).toMatchObject({
      isSidebarShownDocked: false,
    });
    expect(sidebarInputOf({ mode: "overlay", rail, windowWidth: 1600 })).toMatchObject({
      isSidebarShownDocked: false,
    });
  });
});
