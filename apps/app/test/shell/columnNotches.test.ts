import { describe, expect, it, vi } from "vitest";
import type { ColumnKind } from "../../src/shell/columns";
import { type ColumnNotches, type ColumnNotchesInput, columnNotchesOf } from "../../src/shell/columns/columnNotches";
import { notchWidth } from "../../src/shell/paneNotches";

const openQuest = { isRitual: false, state: "Resting", title: "Map the coast" } as const;

/** What the notches are made of, with only what a case names changed; every callback is fresh. */
const inputWith = (changes: Partial<ColumnNotchesInput> = {}): ColumnNotchesInput => ({
  away: [],
  errands: [],
  gap: 0,
  onErrandList: vi.fn(),
  onNewQuest: vi.fn(),
  onQuestList: vi.fn(),
  onReveal: vi.fn(),
  outpost: { id: "harbor", name: "Harbor" },
  quest: openQuest,
  quests: [],
  shown: ["channel", "quest", "errand"],
  ...changes,
});

/** The titles of the notches on an edge, in order. */
const titlesOf = (parts: ColumnNotches["left"]): ReadonlyArray<string> => parts.map((part) => part.title);

describe("columnNotchesOf with every column shown", () => {
  it("gives no column a notch or padding while all three are shown", () => {
    const notchesOf = columnNotchesOf(inputWith());
    for (const kind of ["channel", "quest", "errand"] as const) {
      expect(notchesOf(kind)).toStrictEqual({
        isStraddling: false,
        left: [],
        paddingLeft: 0,
        paddingRight: 0,
        right: [],
      });
    }
  });
});

describe("columnNotchesOf on the left edge", () => {
  it("puts the Outpost's notch, marked by its quests, on the quest column when the channel is away", () => {
    const notchesOf = columnNotchesOf(
      inputWith({
        away: ["channel"],
        quests: [{ state: "Underway" }, { state: "Fulfilled" }],
        shown: ["quest", "errand"],
      }),
    );
    expect(notchesOf("quest")).toMatchObject({
      isStraddling: false,
      left: [{ id: "column-notch-channel", kind: "outpost", state: "Underway", title: "Harbor" }],
      paddingLeft: notchWidth,
      right: [],
    });
    // The quest column stands between, so the channel's notch does not reach the errand column.
    expect(notchesOf("errand").left).toEqual([]);
  });

  it("names the Borderlands in the channel's notch while the Outpost has no id", () => {
    const notchesOf = columnNotchesOf(
      inputWith({ away: ["channel"], outpost: { id: null, name: "Borderlands" }, shown: ["quest"] }),
    );
    expect(notchesOf("quest").left[0]).toMatchObject({ kind: "borderlands", state: null, title: "Borderlands" });
  });

  it("puts the open quest's notch across the line before the errand column, 8 px into each at a 10 px gap", () => {
    const notchesOf = columnNotchesOf(inputWith({ away: ["quest"], gap: 10, shown: ["channel", "errand"] }));
    expect(notchesOf("errand")).toMatchObject({
      isStraddling: true,
      left: [{ id: "column-notch-quest", kind: "quest", state: "Resting", title: "Map the coast" }],
      paddingLeft: 8,
    });
    expect(notchesOf("channel").paddingRight).toBe(8);
  });

  it("reaches into neither column when the gap is wider than a notch", () => {
    const notchesOf = columnNotchesOf(inputWith({ away: ["quest"], gap: 40, shown: ["channel", "errand"] }));
    expect(notchesOf("errand")).toMatchObject({
      isStraddling: true,
      left: [{ title: "Map the coast" }],
      paddingLeft: 0,
    });
    expect(notchesOf("channel").paddingRight).toBe(0);
  });

  it("puts the Quests list notch there instead while no quest is open", () => {
    const notchesOf = columnNotchesOf(
      inputWith({
        away: ["quest"],
        gap: 10,
        quest: null,
        quests: [{ state: "Attention" }],
        shown: ["channel", "errand"],
      }),
    );
    expect(notchesOf("errand").left[0]).toMatchObject({
      id: "column-notch-quest",
      kind: "list",
      listOf: "quest",
      state: "Attention",
      title: "Quests",
    });
  });

  it("marks a Ritual's notch as a Ritual", () => {
    const notchesOf = columnNotchesOf(
      inputWith({
        away: ["quest"],
        quest: { isRitual: true, state: "Underway", title: "Evening rite" },
        shown: ["channel", "errand"],
      }),
    );
    expect(notchesOf("errand").left[0]).toMatchObject({ kind: "ritual", state: "Underway", title: "Evening rite" });
  });

  it("puts the channel and the quest, in that order, on the errand column when only the errand shows", () => {
    // The away columns come in the other order, to show the notch order is the columns'.
    const notchesOf = columnNotchesOf(inputWith({ away: ["quest", "channel"], shown: ["errand"] }));
    const errand = notchesOf("errand");
    expect(titlesOf(errand.left)).toEqual(["Harbor", "Map the coast"]);
    expect(errand.right).toEqual([]);
    expect(errand.isStraddling).toBe(false);
    expect(errand.paddingLeft).toBe(notchWidth);
    expect(errand.paddingRight).toBe(0);
  });

  it("gives an away column no notch when no shown column stands after it", () => {
    const notchesOf = columnNotchesOf(inputWith({ away: ["errand", "quest"], shown: ["channel"] }));
    expect(notchesOf("channel").left).toEqual([]);
    expect(notchesOf("channel").paddingLeft).toBe(0);
  });

  it("brings each away column back when its notch is pressed", () => {
    const onReveal = vi.fn<(kind: ColumnKind) => void>();
    const notchesOf = columnNotchesOf(inputWith({ away: ["channel", "quest"], onReveal, shown: ["errand"] }));
    for (const part of notchesOf("errand").left) part.onReveal();
    expect(onReveal.mock.calls).toEqual([["channel"], ["quest"]]);
  });

  it("gives a column that is not shown no notch and no padding", () => {
    const notchesOf = columnNotchesOf(inputWith({ away: ["quest"], shown: ["channel", "errand"] }));
    expect(notchesOf("quest")).toStrictEqual({
      isStraddling: false,
      left: [],
      paddingLeft: 0,
      paddingRight: 0,
      right: [],
    });
  });
});

describe("columnNotchesOf on the right edge", () => {
  it("puts New quest and Quests on the channel when the quest column is away, each calling its own function", () => {
    const onNewQuest = vi.fn();
    const onQuestList = vi.fn();
    const onReveal = vi.fn();
    const notchesOf = columnNotchesOf(
      inputWith({ away: ["quest"], onNewQuest, onQuestList, onReveal, shown: ["channel"] }),
    );
    const channel = notchesOf("channel");
    expect(channel.right.map((part) => [part.id, part.title])).toEqual([
      ["new:quest", "New quest"],
      ["list:quests", "Quests"],
    ]);
    expect(channel).toMatchObject({ isStraddling: false, left: [], paddingLeft: 0, paddingRight: notchWidth });
    channel.right[0].onReveal();
    channel.right[1].onReveal();
    expect(onNewQuest).toHaveBeenCalledExactlyOnceWith();
    expect(onQuestList).toHaveBeenCalledExactlyOnceWith();
    expect(onReveal).not.toHaveBeenCalled();
  });

  it("puts only Errands on an open quest when the errand column is away", () => {
    const onErrandList = vi.fn();
    const notchesOf = columnNotchesOf(
      inputWith({
        away: ["errand"],
        errands: [{ state: "Underway" }],
        onErrandList,
        shown: ["channel", "quest"],
      }),
    );
    const quest = notchesOf("quest");
    expect(quest.right.map((part) => [part.id, part.title, part.state])).toEqual([
      ["list:errands", "Errands", "Underway"],
    ]);
    expect(quest.paddingRight).toBe(notchWidth);
    quest.right[0].onReveal();
    expect(onErrandList).toHaveBeenCalledExactlyOnceWith();
    // The channel is not the last column, so its quests give it no notch.
    expect(notchesOf("channel").right).toEqual([]);
  });

  it("puts only Errands on a Ritual too", () => {
    const notchesOf = columnNotchesOf(
      inputWith({
        away: ["errand"],
        quest: { isRitual: true, state: "Underway", title: "Evening rite" },
        shown: ["channel", "quest"],
      }),
    );
    expect(titlesOf(notchesOf("quest").right)).toEqual(["Errands"]);
  });

  it("puts nothing on a quest column that is on its list", () => {
    const notchesOf = columnNotchesOf(inputWith({ quest: null, shown: ["channel", "quest"] }));
    expect(notchesOf("quest").right).toEqual([]);
    expect(notchesOf("quest").paddingRight).toBe(0);
  });

  it("puts nothing on an errand column", () => {
    const notchesOf = columnNotchesOf(inputWith({ shown: ["channel", "errand"] }));
    expect(notchesOf("errand").right).toEqual([]);
    expect(notchesOf("errand").paddingRight).toBe(0);
  });

  it("gives Quests and Errands the most urgent active child's state as their dot", () => {
    const questsOnly = columnNotchesOf(
      inputWith({ away: ["quest"], quests: [{ state: "Waiting" }, { state: "Attention" }], shown: ["channel"] }),
    );
    expect(questsOnly("channel").right[1]).toMatchObject({ state: "Attention", title: "Quests" });
    const errandsOnly = columnNotchesOf(
      inputWith({
        away: ["errand"],
        errands: [{ state: "Resting" }, { state: "Failed" }],
        shown: ["channel", "quest"],
      }),
    );
    expect(errandsOnly("quest").right[0]).toMatchObject({ state: "Failed", title: "Errands" });
  });

  it("gives Quests and Errands no dot while every child is archived or finished", () => {
    const questsOnly = columnNotchesOf(
      inputWith({
        away: ["quest"],
        quests: [{ isArchived: true, state: "Failed" }, { state: "Fulfilled" }, { state: "Archived" }],
        shown: ["channel"],
      }),
    );
    expect(questsOnly("channel").right[1]).toMatchObject({ state: null, title: "Quests" });
    const errandsOnly = columnNotchesOf(
      inputWith({
        away: ["errand"],
        errands: [{ isArchived: true, state: "Attention" }, { state: "Fulfilled" }],
        shown: ["channel", "quest"],
      }),
    );
    expect(errandsOnly("quest").right[0]).toMatchObject({ state: null, title: "Errands" });
  });
});
