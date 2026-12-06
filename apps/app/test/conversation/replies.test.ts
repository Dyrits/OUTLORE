import type { ThreadSummary } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { canReplyOf } from "../../src/conversation/replyEligibility";

// A quest's top thread against one of its errands; a Ritual's own conversation has neither, so a plain record is enough.
const quest = { parentId: null } as Pick<ThreadSummary, "parentId">;
const errand = { parentId: "t_quest" } as Pick<ThreadSummary, "parentId">;

describe("which conversation offers Reply on its messages", () => {
  it("offers Reply in a quest's own conversation in a window with no sidebar", () => {
    expect(canReplyOf(quest, true, false)).toBe(true);
  });

  it("offers no Reply in a window that shows the sidebar, which already points the quest at a message", () => {
    expect(canReplyOf(quest, true, true)).toBe(false);
  });

  it("offers no Reply in an errand's pane, wherever the window shows its sidebar", () => {
    expect(canReplyOf(errand, true, false)).toBe(false);
    expect(canReplyOf(errand, true, true)).toBe(false);
  });

  it("offers no Reply in a conversation that takes no turns, such as a Ritual's own", () => {
    expect(canReplyOf(quest, false, false)).toBe(false);
  });
});
