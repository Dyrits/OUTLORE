import { afterEach, describe, expect, it } from "vitest";
import type { PlannedColumn } from "../../src/shell/columns/columnPlan";
import {
  type ColumnShares,
  columnSharesOf,
  readColumnShares,
  rememberColumnShares,
  resizedShares,
  sharesOf,
  shownWeightsOf,
} from "../../src/shell/columns/columnShares";

// The rules of the shares (realm-workspaces, task 08): the weights the plan scales to its room, the drag that moves
// room between two neighbours, and the one list the device keeps of what a drag made.

const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

afterEach(() => {
  if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
  else Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
});

/** Replaces the browser's storage with an empty one the test can fill. */
const useEmptyStorage = () => {
  const kept = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, text: string) => {
        kept.set(key, text);
      },
    },
  });
};

describe("shownWeightsOf", () => {
  it("gives a column with no stored width the mean of the stored ones, 500 for the errand beside 600 and 400", () => {
    const shares: ColumnShares = { channel: 600, quest: 400 };
    expect(shownWeightsOf(shares, ["channel", "quest", "errand"])).toEqual([600, 400, 500]);
  });

  it("gives every column the weight one when nothing is stored, which shares the room equally", () => {
    expect(shownWeightsOf({}, ["channel", "quest", "errand"])).toEqual([1, 1, 1]);
  });

  it("counts a stored width the window no longer shows in the mean, since the drag that kept it showed it then", () => {
    expect(shownWeightsOf({ channel: 700, quest: 500 }, ["quest", "errand"])).toEqual([500, 600]);
  });
});

describe("sharesOf", () => {
  it("keeps the weights' proportion over the room they were stored at", () => {
    expect(sharesOf(1500, [600, 400, 500], 380)).toEqual([600, 400, 500]);
  });

  it("scales the weights to a smaller room, holding none under the least width", () => {
    // The quest's 312 px share is under 380 px, then the errand's 359 px: both stand at the least width and the
    // channel takes the room they release.
    expect(sharesOf(1170, [600, 400, 500], 380)).toEqual([410, 380, 380]);
  });

  it("leaves every column the least width when the room holds exactly the two least widths", () => {
    expect(sharesOf(760, [600, 400], 380)).toEqual([380, 380]);
  });
});

describe("resizedShares", () => {
  it("moves room from the left column to the right as the edge drags right", () => {
    const next = resizedShares({
      dx: 100,
      leastWidth: 380,
      left: "channel",
      right: "quest",
      widths: { channel: 600, quest: 600 },
    });
    expect(next).toEqual({ channel: 700, quest: 500 });
  });

  it("stops a drag past the limit at the least width, on either side", () => {
    const leftward = resizedShares({
      dx: -1000,
      leastWidth: 380,
      left: "channel",
      right: "quest",
      widths: { channel: 600, quest: 400 },
    });
    expect(leftward).toEqual({ channel: 380, quest: 620 });
    const rightward = resizedShares({
      dx: 1000,
      leastWidth: 380,
      left: "channel",
      right: "quest",
      widths: { channel: 600, quest: 400 },
    });
    expect(rightward).toEqual({ channel: 620, quest: 380 });
  });

  it("leaves every other shown column the width it had", () => {
    const next = resizedShares({
      dx: 50,
      leastWidth: 380,
      left: "quest",
      right: "errand",
      widths: { channel: 600, errand: 500, quest: 400 },
    });
    expect(next).toEqual({ channel: 600, errand: 450, quest: 450 });
  });
});

describe("columnSharesOf", () => {
  it("keeps the width of each shown column, and no other", () => {
    const columns: ReadonlyArray<PlannedColumn> = [
      { kind: "channel", width: 600 },
      { kind: "quest", width: 400 },
    ];
    expect(columnSharesOf(columns)).toEqual({ channel: 600, quest: 400 });
  });
});

describe("the device's list of shares", () => {
  it("keeps what a drag stores, and forgets it when Equal widths stores nothing", () => {
    useEmptyStorage();
    rememberColumnShares({ channel: 600, quest: 400 });
    expect(readColumnShares()).toEqual({ channel: 600, quest: 400 });
    rememberColumnShares({});
    expect(readColumnShares()).toEqual({});
  });

  it("starts with nothing where the storage holds none, or holds what it cannot read", () => {
    useEmptyStorage();
    expect(readColumnShares()).toEqual({});
    globalThis.localStorage.setItem("outlore:column-shares-1", "not json");
    expect(readColumnShares()).toEqual({});
    globalThis.localStorage.setItem(
      "outlore:column-shares-1",
      JSON.stringify({ channel: 600, foreign: 20, quest: "wide" }),
    );
    expect(readColumnShares()).toEqual({ channel: 600 });
  });
});
