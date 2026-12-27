import { describe, expect, it } from "vitest";
import { stateMarkShapes } from "../../src/ui/stateMarkShapes";

describe("The state marks (CHG-1064)", () => {
  it("tell every state apart by shape, so color is never the only sign", () => {
    const told = ["Attention", "Underway", "Waiting", "Resting", "Fresh", "Fulfilled", "Failed", "Stopped"] as const;
    expect(new Set(told.map((state) => stateMarkShapes[state].path)).size).toBe(told.length);
  });

  it("fill Resting's disc and leave Fresh's ring open, which is what tells two circles apart", () => {
    expect(stateMarkShapes.Resting.strokeWidth).toBeNull();
    expect(stateMarkShapes.Fresh.strokeWidth).not.toBeNull();
  });

  it("draw Fresh and Archived alike, both with nothing going on", () => {
    expect(stateMarkShapes.Archived).toBe(stateMarkShapes.Fresh);
  });
});
