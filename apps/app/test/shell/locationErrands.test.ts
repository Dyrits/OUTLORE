import { MissionId, ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { initialLocation, navigate } from "../../src/shell/location";
import { windowViewOf } from "../../src/shell/windowView";

// How the window counts the errands it opens (realm-workspaces, review fix A), so the wide window's errand panel comes
// back when the errand already open is opened again.

const quest = MissionId.make("quest");
const thread = ThreadId.make("thread");

describe("counting the errands the window opens", () => {
  it("counts every errand named, also one that is already open, and never the errand list", () => {
    const opened = navigate(initialLocation(null), { id: thread, missionId: quest, type: "thread" });
    expect(opened.errandOpenCount).toBe(1);
    const again = navigate(opened, { id: thread, missionId: quest, type: "thread" });
    // The quest and the errand are the same, so only the errand count says it was opened again.
    expect(again.openCount).toBe(opened.openCount);
    expect(again.openThread).toBe(thread);
    expect(again.errandOpenCount).toBe(2);
    expect(windowViewOf(again).quest?.errandOpenCount).toBe(2);
    const list = navigate(again, { id: null, missionId: quest, type: "thread" });
    expect(list.errandOpenCount).toBe(2);
    expect(navigate(list, { id: quest, type: "quest" }).errandOpenCount).toBe(2);
  });

  it("keeps the count for the Workshop's parked quest", () => {
    const opened = navigate(initialLocation(null), { id: thread, missionId: quest, type: "thread" });
    const workshop = navigate(opened, { type: "workshop" });
    expect(windowViewOf(workshop).quest?.errandOpenCount).toBe(1);
  });
});
