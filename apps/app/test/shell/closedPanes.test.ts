import { describe, expect, it } from "vitest";
import { createClosedPanes } from "../../src/shell/arrangement/closedPanes";

const anyPane = () => true;

describe("remembering the panes a quest closed", () => {
  it("hands back the pane closed last first, once each", () => {
    const closed = createClosedPanes();
    closed.push("quest", "errand-a");
    closed.push("quest", "errand-b");
    expect(closed.take("quest", anyPane)).toBe("errand-b");
    expect(closed.take("quest", anyPane)).toBe("errand-a");
    expect(closed.take("quest", anyPane)).toBeNull();
  });

  it("keeps each quest's panes apart", () => {
    const closed = createClosedPanes();
    closed.push("quest", "errand-a");
    expect(closed.has("other", anyPane)).toBe(false);
    expect(closed.has("quest", anyPane)).toBe(true);
  });

  it("passes over the panes that cannot be reopened now and keeps them for later", () => {
    const closed = createClosedPanes();
    closed.push("quest", "errand-a");
    closed.push("quest", "errand-gone");
    expect(closed.take("quest", (paneId) => paneId !== "errand-gone")).toBe("errand-a");
    expect(closed.take("quest", anyPane)).toBe("errand-gone");
  });

  it("lists a pane closed twice only once and forgets the oldest beyond ten", () => {
    const closed = createClosedPanes();
    for (let index = 0; index < 12; index += 1) closed.push("quest", `errand-${index}`);
    closed.push("quest", "errand-11");
    const taken: string[] = [];
    for (let paneId = closed.take("quest", anyPane); paneId !== null; paneId = closed.take("quest", anyPane))
      taken.push(paneId);
    expect(taken).toHaveLength(10);
    expect(taken[0]).toBe("errand-11");
    expect(taken.at(-1)).toBe("errand-2");
  });
});
