import { describe, expect, it, vi } from "vitest";
import { questContextActionsOf } from "../../src/shell/questContextRules";

const questActs = () => ({
  archive: vi.fn(),
  markDone: vi.fn(),
  markNotDone: vi.fn(),
  move: vi.fn(),
  open: vi.fn(),
  rename: vi.fn(),
});

const labelsOf = (actions: ReadonlyArray<{ readonly label: string }>) => actions.map((action) => action.label);

describe("a quest row's secondary-click menu", () => {
  it("opens, renames, ends and moves the quest", () => {
    const act = questActs();
    const destination = { id: null, name: "Borderlands" };
    const actions = questContextActionsOf({ isEmpty: false, state: "Resting" }, [destination], act);
    expect(labelsOf(actions)).toEqual(["Open", "Rename…", "Mark as done", "Move to Borderlands", "Archive quest"]);
    actions[3]?.onPress();
    expect(act.move).toHaveBeenCalledWith(destination);
  });

  it("offers the way back from done, and deletes an empty quest", () => {
    const actions = questContextActionsOf({ isEmpty: true, state: "Fulfilled" }, [], questActs());
    expect(labelsOf(actions)).toEqual(["Open", "Rename…", "Mark as not done", "Delete quest"]);
  });
});
