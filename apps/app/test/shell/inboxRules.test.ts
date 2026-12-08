import { type InboxRow, MessageId, MissionId, QuestionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { inboxDestinationOf, inboxLabelOf, inboxTargetOf } from "../../src/shell/inboxRules";

describe("Inbox labels and navigation targets", () => {
  it("formats every InboxRowKind in the agreed words", () => {
    expect(inboxLabelOf({ count: 1, kind: "Question" })).toBe("Asks you");
    expect(inboxLabelOf({ count: 1, kind: "Suggestion" })).toBe("Asks where this goes");
    expect(inboxLabelOf({ count: 1, kind: "BudgetHold" })).toBe("Budget reached");
    expect(inboxLabelOf({ count: 1, kind: "ChatterHold" })).toBe("Paused");
    expect(inboxLabelOf({ count: 1, kind: "Failure" })).toBe("Failed");
    expect(inboxLabelOf({ count: 1, kind: "MissingFolder" })).toBe("Folder missing");
    expect(inboxLabelOf({ count: 3, kind: "Unread" })).toBe("3 new");
  });

  it("routes channel, quest, Ritual run, and errand rows to their exact destination and scroll target", () => {
    const missionId = MissionId.make("m1");
    const topThreadId = ThreadId.make("t-top");
    const errandThreadId = ThreadId.make("t-errand");
    const outpostId = WorkspaceId.make("w1");

    const questRow: InboxRow = {
      at: 100,
      count: 1,
      kind: "Question",
      messageId: null,
      missionId,
      outpostId,
      questionId: QuestionId.make("q1"),
      suggestionId: null,
      targetKind: "Quest",
      threadId: topThreadId,
      title: "Deploy",
    };
    expect(inboxDestinationOf(questRow)).toEqual({
      kind: "quest",
      missionId,
      target: { messageId: null, questionId: QuestionId.make("q1"), threadId: topThreadId, waitingAt: null },
    });

    const errandRow: InboxRow = {
      ...questRow,
      kind: "Unread",
      messageId: MessageId.make("msg-9"),
      questionId: null,
      targetKind: "Errand",
      threadId: errandThreadId,
    };
    expect(inboxDestinationOf(errandRow)).toEqual({
      kind: "errand",
      missionId,
      target: { messageId: MessageId.make("msg-9"), questionId: null, threadId: errandThreadId, waitingAt: null },
      threadId: errandThreadId,
    });

    const ritualRunRow: InboxRow = {
      ...questRow,
      kind: "Failure",
      missionId: MissionId.make("ritual-1"),
      questionId: null,
      targetKind: "Errand",
      threadId: ThreadId.make("run-1"),
      title: "Nightly check",
    };
    expect(inboxDestinationOf(ritualRunRow)).toEqual({
      kind: "errand",
      missionId: MissionId.make("ritual-1"),
      target: null,
      threadId: ThreadId.make("run-1"),
    });

    const channelRow: InboxRow = {
      ...questRow,
      kind: "Unread",
      messageId: MessageId.make("msg-ch"),
      missionId: MissionId.make("gm-channel"),
      questionId: null,
      targetKind: "Channel",
    };
    expect(inboxDestinationOf(channelRow)).toEqual({
      kind: "channel",
      outpostId,
      target: { messageId: MessageId.make("msg-ch"), questionId: null, threadId: topThreadId, waitingAt: null },
    });
    expect(inboxTargetOf({ ...channelRow, messageId: null })).toBeNull();
  });
});
