import { describe, expect, it } from "vitest";
import { arrangementRecentsOf } from "../../src/shell/importArrangementRecents";
import { createSplitPaneLayoutsText } from "../fixtures/splitPaneLayouts";

// What the saved layouts hand over, and in what order: each quest is put at the front of the recents in turn, so the
// order here is the reverse of the list Quick open shows, the latest quest last.

type Layouts = ReadonlyArray<readonly [string, unknown]>;

// The quests handed over for the one host stored.
const handedOverOf = (quests: Layouts): ReadonlyArray<string> =>
  arrangementRecentsOf(createSplitPaneLayoutsText([["local", quests]]))[0]?.quests ?? [];

describe("reading the split panes' saved layouts", () => {
  it("reads nothing where no layouts are stored", () => {
    expect(arrangementRecentsOf(null)).toEqual([]);
  });

  it("reads a damaged record as nothing", () => {
    for (const damaged of [
      "",
      "{not json",
      "null",
      "[]",
      '{"version": 1}',
      '{"hosts": []}',
      '{"hosts": {"local": "damaged"}}',
      '{"hosts": {"local": {"quest-1": "damaged"}}}',
    ])
      expect(arrangementRecentsOf(damaged)).toEqual([]);
  });

  it("hands a host's quests over oldest first, wherever they stand in the record", () => {
    expect(
      handedOverOf([
        ["quest-late", { openedAt: 2 }],
        ["quest-early", { openedAt: 1 }],
      ]),
    ).toEqual(["quest-early", "quest-late"]);
  });

  it("keeps each host apart, in the order the record stores them", () => {
    expect(
      arrangementRecentsOf(
        createSplitPaneLayoutsText([
          ["host-2", [["quest-other", {}]]],
          [
            "local",
            [
              ["quest-late", { openedAt: 2 }],
              ["quest-early", { openedAt: 1 }],
            ],
          ],
        ]),
      ),
    ).toEqual([
      { hostKey: "host-2", quests: ["quest-other"] },
      { hostKey: "local", quests: ["quest-early", "quest-late"] },
    ]);
  });

  it("reads a record as the split panes wrote it, layout and all", () => {
    expect(
      arrangementRecentsOf(
        JSON.stringify({
          hosts: {
            local: {
              "quest-middle": { openedAt: 20 },
              "quest-newest": {
                arrangement: {
                  _tag: "Split",
                  axis: "vertical",
                  children: [
                    { _tag: "Leaf", paneId: "quest-newest" },
                    { _tag: "Leaf", paneId: "errand-1" },
                  ],
                  weights: [0.6, 0.4],
                },
                folded: ["errand-1"],
                openedAt: 30,
                recency: ["quest-newest", "errand-1"],
                updatedAt: 31,
              },
              "quest-oldest": { openedAt: 10, updatedAt: 50 },
            },
          },
          version: 1,
        }),
      ),
    ).toEqual([{ hostKey: "local", quests: ["quest-oldest", "quest-middle", "quest-newest"] }]);
  });

  it("reads a layout saved before its opened time was kept as opened when it last changed", () => {
    expect(
      handedOverOf([
        ["quest-changed-lately", { updatedAt: 40 }],
        ["quest-opened-lately", { openedAt: 30 }],
      ]),
    ).toEqual(["quest-opened-lately", "quest-changed-lately"]);
  });

  it("stands a quest whose layout says no time with the oldest", () => {
    expect(
      handedOverOf([
        ["quest-undated", {}],
        ["quest-dated", { openedAt: 1 }],
      ]),
    ).toEqual(["quest-undated", "quest-dated"]);
  });

  it("hands quests opened at the same time over in reverse stored order", () => {
    expect(
      handedOverOf([
        ["quest-first", { openedAt: 5 }],
        ["quest-second", { openedAt: 5 }],
        ["quest-third", { openedAt: 5 }],
      ]),
    ).toEqual(["quest-third", "quest-second", "quest-first"]);
  });

  it("names a quest whose layout is damaged, as its record still names it", () => {
    expect(
      handedOverOf([
        ["quest-sound", { openedAt: 2 }],
        ["quest-damaged", { arrangement: "nonsense", openedAt: 3 }],
      ]),
    ).toEqual(["quest-sound", "quest-damaged"]);
  });

  it("drops a quest or a host whose entry is no record, keeping the others", () => {
    expect(
      arrangementRecentsOf(
        JSON.stringify({
          hosts: {
            "host-broken": ["quest-lost"],
            local: { "quest-kept": { openedAt: 1 }, "quest-lost": "damaged" },
          },
          version: 1,
        }),
      ),
    ).toEqual([{ hostKey: "local", quests: ["quest-kept"] }]);
  });
});
