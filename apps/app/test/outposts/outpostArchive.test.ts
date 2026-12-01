import { MissionId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  archiveLabelOf,
  matchingArchivedOutpostsOf,
  retainedArchiveChoicesOf,
} from "../../src/outposts/outpostArchive";

describe("reviewing outpost archive choices", () => {
  it("drops removed and working quests while keeping eligible selected quests", () => {
    const kept = MissionId.make("kept");
    const working = MissionId.make("working");
    const removed = MissionId.make("removed");
    const selected = new Set([kept, working, removed]);
    expect(
      retainedArchiveChoicesOf(selected, [
        { id: kept, isWorking: false },
        { id: working, isWorking: true },
        { id: MissionId.make("not-selected"), isWorking: false },
      ]),
    ).toEqual(new Set([kept]));
    expect(selected).toEqual(new Set([kept, working, removed]));
    expect(retainedArchiveChoicesOf(selected, [])).toEqual(new Set());
  });

  it("names the stop and move effects on the confirming button", () => {
    expect(archiveLabelOf(0, 0)).toBe("Archive outpost");
    expect(archiveLabelOf(1, 0)).toBe("Stop and archive outpost");
    expect(archiveLabelOf(0, 2)).toBe("Archive outpost, move 2");
    expect(archiveLabelOf(3, 2)).toBe("Stop and archive outpost, move 2");
  });
});

describe("searching archived outposts", () => {
  it("ignores search case and surrounding whitespace without changing records", () => {
    const garden = { outpost: { name: "Garden" }, snapshot: "garden" };
    const records = [garden, { outpost: { name: "Workshop" }, snapshot: "workshop" }];
    expect(matchingArchivedOutpostsOf(records, "  ARD  ")).toEqual([garden]);
    expect(matchingArchivedOutpostsOf(records, " ")).toEqual(records);
    expect(matchingArchivedOutpostsOf(records, "missing")).toEqual([]);
  });
});
