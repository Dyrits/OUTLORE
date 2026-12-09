import { MessageId, MissionId, ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  commentTargetThreadIdOf,
  isEmptyReadOnlyErrandOf,
  isReadOnlyErrandOf,
} from "../../src/conversation/errandReadOnlyRules";
import { focusThreadComposer, registerComposerFocus } from "../../src/conversation/useComments";

// Task 38: wide errands (non-aside) are read-only; asides, quests, and narrow windows keep their composer.

describe("read-only errand rules", () => {
  const topThreadId = ThreadId.make("t-top");
  const errandThreadId = ThreadId.make("t-errand");

  it("marks non-aside errands read-only only in the wide window", () => {
    expect(isReadOnlyErrandOf({ parentId: topThreadId }, { isAside: false }, true)).toBe(true);
    expect(isReadOnlyErrandOf({ parentId: topThreadId }, { isAside: false }, false)).toBe(false);
    expect(isReadOnlyErrandOf({ parentId: topThreadId }, { isAside: true }, true)).toBe(false);
    expect(isReadOnlyErrandOf({ parentId: null }, { isAside: false }, true)).toBe(false);
  });

  it("detects empty read-only errands that only offer Delete", () => {
    expect(isEmptyReadOnlyErrandOf(true, [])).toBe(true);
    expect(isEmptyReadOnlyErrandOf(true, [{ id: MessageId.make("m-1") }])).toBe(false);
    expect(isEmptyReadOnlyErrandOf(false, [])).toBe(false);
  });

  it("routes comments on a read-only errand to the parent quest's top thread", () => {
    const detail = {
      mission: { id: MissionId.make("m-1"), topThreadId },
      thread: { id: errandThreadId },
    };
    expect(commentTargetThreadIdOf(detail, true)).toBe(topThreadId);
    expect(commentTargetThreadIdOf(detail, false)).toBe(errandThreadId);
  });

  it("focuses the parent quest's registered composer when a comment is added to it", () => {
    let focusCount = 0;
    const unregister = registerComposerFocus(topThreadId, () => {
      focusCount += 1;
    });
    focusThreadComposer(topThreadId);
    expect(focusCount).toBe(1);
    unregister();
    focusThreadComposer(topThreadId);
    expect(focusCount).toBe(1);
  });
});
