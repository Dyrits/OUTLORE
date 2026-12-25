import type { MissionDetail, ThreadId, ThreadSummary } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { errandsChipOf, isTightHeader, questSubtitleOf } from "../../src/conversation/questHeadingRules";

// What a narrow window's heading says under the title, and on the errands chip (CHG-1069).

const thread = (id: string, parentId: string | null, rest: Partial<ThreadSummary> = {}) =>
  ({ id: id as ThreadId, parentId: parentId as ThreadId | null, ...rest }) as ThreadSummary;

const detailOf = ({
  mission = {},
  shown = thread("top", null),
  threads = [shown],
}: {
  mission?: Partial<MissionDetail["mission"]>;
  shown?: ThreadSummary;
  threads?: ReadonlyArray<ThreadSummary>;
}) =>
  ({
    mission: { ritual: null, state: "Attention", title: "Release 2.4", workspaceName: "storefront", ...mission },
    thread: shown,
    threads,
  }) as unknown as MissionDetail;

describe("the line under a quest's title", () => {
  it("says how the quest stands and in which Outpost", () => {
    expect(questSubtitleOf(detailOf({}))).toBe("Attention in storefront");
  });

  it("names the Borderlands for a quest in no Outpost", () => {
    expect(questSubtitleOf(detailOf({ mission: { state: "Resting", workspaceName: null } }))).toBe(
      "Resting in the Borderlands",
    );
  });

  it("says a Ritual is one", () => {
    const ritual = {} as MissionDetail["mission"]["ritual"];
    expect(questSubtitleOf(detailOf({ mission: { ritual } }))).toBe("Attention Ritual in storefront");
  });

  it("says which quest an errand belongs to, with the state its row shows", () => {
    const errand = thread("errand", "top", { state: "Resting" });
    const listed = thread("errand", "top", { shownState: "Underway" });
    expect(questSubtitleOf(detailOf({ shown: errand, threads: [thread("top", null), listed] }))).toBe(
      "Underway errand of Release 2.4",
    );
  });
});

describe("the errands chip", () => {
  it("is absent where a quest has no errand", () => {
    expect(errandsChipOf([thread("top", null)])).toBeNull();
  });

  it("counts the errands that are not archived", () => {
    const threads = [
      thread("top", null),
      thread("first", "top"),
      thread("second", "first"),
      thread("old", "top", { isArchived: true }),
    ];
    expect(errandsChipOf(threads)).toBe("2 errands");
    expect(errandsChipOf(threads.slice(0, 2))).toBe("1 errand");
  });

  it("stays, without a count, where only archived errands are left", () => {
    expect(errandsChipOf([thread("top", null), thread("old", "top", { isArchived: true })])).toBe("Errands");
  });
});

describe("a wide window's narrow column", () => {
  it("shows the state and Done as their marks, and keeps the words until it is measured", () => {
    expect([null, 519, 520].map(isTightHeader)).toEqual([false, true, false]);
  });
});
