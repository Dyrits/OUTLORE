import { describe, expect, it } from "vitest";
import {
  isRitualRowStacked,
  questMenuActionsOf,
  questNoteOf,
  ritualMarkStateOf,
  ritualRunNoteOf,
} from "../../src/shell/channelListRules";

const hour = 3_600_000;

describe("what a quest's row says under its title", () => {
  it("quotes the Companion's latest words as one line, else the owner's, else how the quest stands", () => {
    const state = "Resting" as const;
    expect(questNoteOf({ lastExchange: { owner: "Go", reply: "**Done.**\nTests pass." }, state })).toBe(
      "Done. Tests pass.",
    );
    expect(questNoteOf({ lastExchange: { owner: "Run the tests", reply: null }, state })).toBe("Run the tests");
    expect(questNoteOf({ lastExchange: { owner: null, reply: null }, state })).toBe("Resting");
  });
});

describe("what a quest's row menu offers", () => {
  const act = { archive: () => {}, markDone: () => {}, markNotDone: () => {} };

  it("marks a quest done, or takes the mark back, and archives it or deletes one never written in", () => {
    expect(questMenuActionsOf({ isEmpty: false, state: "Resting" }, act)).toEqual([
      { label: "Mark as done", onPress: act.markDone },
      { label: "Archive quest", onPress: act.archive },
    ]);
    expect(questMenuActionsOf({ isEmpty: true, state: "Fulfilled" }, act)).toEqual([
      { label: "Mark as not done", onPress: act.markNotDone },
      { label: "Delete quest", onPress: act.archive },
    ]);
  });
});

describe("how a Ritual's row tells how it stands", () => {
  it("names how its last run went and how long ago", () => {
    const now = 2 * hour;
    const noteOf = (lastRunState: "Done" | "Failed" | "Interrupted" | "Underway", lastRunAt = 0) =>
      ritualRunNoteOf({ lastRunAt, lastRunState }, "Resting", now);
    expect(noteOf("Done")).toBe("ran 2h ago");
    expect(noteOf("Failed")).toBe("failed 2h ago");
    expect(noteOf("Interrupted")).toBe("interrupted 2h ago");
    expect(noteOf("Done", now)).toBe("ran just now");
    expect(noteOf("Underway")).toBe("running");
    expect(ritualRunNoteOf({ lastRunAt: null, lastRunState: null }, "Fresh", now)).toBe("not run yet");
  });

  it("says that a Ritual needs the owner before how it runs", () => {
    const underway = { lastRunAt: 0, lastRunState: "Underway" as const };
    expect(ritualRunNoteOf(underway, "Attention", hour)).toBe("needs you");
    expect(ritualMarkStateOf(underway, "Attention")).toBe("Attention");
  });

  it("marks a failed or running Ritual apart, and gives the others a ring", () => {
    expect(ritualMarkStateOf({ lastRunState: "Failed" }, "Resting")).toBe("Failed");
    expect(ritualMarkStateOf({ lastRunState: "Underway" }, "Underway")).toBe("Underway");
    expect(ritualMarkStateOf({ lastRunState: "Done" }, "Resting")).toBe("Fresh");
    expect(ritualMarkStateOf({ lastRunState: null }, "Fresh")).toBe("Fresh");
  });
});

describe("where a Ritual row's controls stand", () => {
  it("puts them under the name on a phone or in a narrow column, and beside it otherwise", () => {
    expect(isRitualRowStacked({ isTouch: true, width: 900 })).toBe(true);
    expect(isRitualRowStacked({ isTouch: false, width: 380 })).toBe(true);
    expect(isRitualRowStacked({ isTouch: false, width: 560 })).toBe(false);
    // Not yet measured.
    expect(isRitualRowStacked({ isTouch: false, width: 0 })).toBe(false);
  });
});
