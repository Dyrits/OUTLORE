import { describe, expect, it, vi } from "vitest";
import type { ColumnKind } from "../../src/shell/columns";
import { columnNotchesOf } from "../../src/shell/columns/columnNotches";
import { notchWidth, straddleReachOf } from "../../src/shell/paneNotches";

// The exhaustive check of the column notches: every set of shown columns with the rest away, a quest open or not, over
// three gaps, apart from the exact cases columnNotches.test.ts holds, so each file stays within the size limit.

const order: ReadonlyArray<ColumnKind> = ["channel", "quest", "errand"];
const shownSets: ReadonlyArray<ReadonlyArray<ColumnKind>> = [
  ["channel"],
  ["quest"],
  ["errand"],
  ["channel", "quest"],
  ["channel", "errand"],
  ["quest", "errand"],
  ["channel", "quest", "errand"],
];

describe("columnNotchesOf over every arrangement", () => {
  it("stands each away column's notch on the first shown column after it, and never a New errand notch", () => {
    const titles = new Set<string>();
    for (const shown of shownSets) {
      const away = order.filter((kind) => !shown.includes(kind));
      // The column an away column's notch stands on: the first shown one after it, if any.
      const holderOf = (kind: ColumnKind): ColumnKind | undefined =>
        shown.find((shownKind) => order.indexOf(shownKind) > order.indexOf(kind));
      for (const quest of [null, { isRitual: false, state: "Resting" as const, title: "Map the coast" }]) {
        for (const gap of [0, 10, 40]) {
          const onReveal = vi.fn<(kind: ColumnKind) => void>();
          const notchesOf = columnNotchesOf({
            away,
            errands: [],
            gap,
            onErrandList: () => {},
            onNewQuest: () => {},
            onQuestList: () => {},
            onReveal,
            outpost: { id: "harbor", name: "Harbor" },
            quest,
            quests: [],
            shown,
          });
          shown.forEach((kind, index) => {
            const notches = notchesOf(kind);
            const isLast = index === shown.length - 1;
            const expectedLeft = away.filter((awayKind) => holderOf(awayKind) === kind);
            const expectedRight = isLast
              ? kind === "channel"
                ? ["new:quest", "list:quests"]
                : kind === "quest" && quest !== null
                  ? ["list:errands"]
                  : []
              : [];
            // Across the line to the column before, which only a column with one before it has.
            const expectedLeftReach = expectedLeft.length === 0 ? 0 : index > 0 ? straddleReachOf(gap) : notchWidth;
            const nextLeft = isLast ? [] : away.filter((awayKind) => holderOf(awayKind) === shown[index + 1]);
            const expectedRightRoom =
              expectedRight.length > 0 ? notchWidth : nextLeft.length > 0 ? straddleReachOf(gap) : 0;
            expect({
              isStraddling: notches.isStraddling,
              left: notches.left.map((part) => part.id),
              paddingLeft: notches.paddingLeft,
              paddingRight: notches.paddingRight,
              right: notches.right.map((part) => part.id),
            }).toEqual({
              isStraddling: expectedLeft.length > 0 && index > 0,
              left: expectedLeft.map((awayKind) => `column-notch-${awayKind}`),
              paddingLeft: expectedLeftReach,
              paddingRight: expectedRightRoom,
              right: expectedRight,
            });
            for (const part of [...notches.left, ...notches.right]) titles.add(part.title);
            for (const part of notches.left) part.onReveal();
          });
          expect(onReveal.mock.calls).toEqual(
            away.filter((kind) => holderOf(kind) !== undefined).map((kind) => [kind]),
          );
        }
      }
    }
    expect(titles.size).toBeGreaterThan(0);
    expect(titles.has("New errand")).toBe(false);
  });
});
