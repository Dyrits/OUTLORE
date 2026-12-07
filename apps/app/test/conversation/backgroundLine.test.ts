import { type BackgroundTaskView, ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  automaticRepliesLabelOf,
  backgroundSinceLabelOf,
  backgroundTaskDetailsOf,
  backgroundTasksOf,
} from "../../src/conversation/backgroundRules.ts";

const task = (overrides: Partial<BackgroundTaskView> = {}): BackgroundTaskView => ({
  command: "sleep 6 && echo done",
  description: "Sleep",
  id: "bg1",
  output: null,
  startedAt: 1000,
  threadId: ThreadId.make("t-quest"),
  ...overrides,
});

describe("background work automatic replies rules (Task 42)", () => {
  it("formats singular and plural automatic reply labels", () => {
    expect(automaticRepliesLabelOf(1)).toBe("1 automatic reply");
    expect(automaticRepliesLabelOf(2)).toBe("2 automatic replies");
    expect(automaticRepliesLabelOf(5)).toBe("5 automatic replies");
  });

  it("shows running background tasks only for a quest's own thread, never for an errand", () => {
    const questTask = task();
    const errandTask = task({ id: "bg2", threadId: ThreadId.make("t-errand") });
    expect(
      backgroundTasksOf({
        background: [questTask, errandTask],
        thread: { id: ThreadId.make("t-quest"), parentId: null } as never,
      }),
    ).toEqual([questTask]);
    expect(
      backgroundTasksOf({
        background: [questTask, errandTask],
        thread: { id: ThreadId.make("t-errand"), parentId: ThreadId.make("t-quest") } as never,
      }),
    ).toEqual([]);
  });

  it("shows command and output when present, or the fallback when neither is given", () => {
    expect(backgroundTaskDetailsOf({ command: "sleep 6", output: null })).toEqual({
      command: "sleep 6",
      emptyText: null,
      output: null,
    });
    expect(backgroundTaskDetailsOf({ command: null, output: null })).toEqual({
      command: null,
      emptyText: "The harness gives no more.",
      output: null,
    });
    expect(backgroundTaskDetailsOf({ command: "  ", output: "" })).toEqual({
      command: null,
      emptyText: "The harness gives no more.",
      output: null,
    });
  });

  it("formats relative running durations", () => {
    expect(backgroundSinceLabelOf(10_000, 12_000)).toBe("just now");
    expect(backgroundSinceLabelOf(10_000, 35_000)).toBe("25s ago");
    expect(backgroundSinceLabelOf(10_000, 190_000)).toBe("3m ago");
    expect(backgroundSinceLabelOf(10_000, 7_210_000)).toBe("2h ago");
  });
});
