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

  it("routes channel, quest, and errand rows to their exact destination and scroll target", () => {
    const missionId = MissionId.make("m1");
    const topThreadId = ThreadId.make("t-top");
    const errandThreadId = ThreadId.make("t-errand");
    const outpostId = WorkspaceId.make("w1");
    const ownerMissions = [{ id: missionId, topThreadId }];

    const questRow: InboxRow = {
      at: 100,
      count: 1,
      kind: "Question",
      messageId: null,
      missionId,
      outpostId,
      questionId: QuestionId.make("q1"),
      threadId: topThreadId,
      title: "Deploy",
    };
    expect(inboxDestinationOf(questRow, ownerMissions)).toEqual({
      kind: "quest",
      missionId,
      target: { messageId: null, questionId: QuestionId.make("q1"), threadId: topThreadId, waitingAt: null },
    });

    const errandRow: InboxRow = {
      ...questRow,
      kind: "Unread",
      messageId: MessageId.make("msg-9"),
      questionId: null,
      threadId: errandThreadId,
    };
    expect(inboxDestinationOf(errandRow, ownerMissions)).toEqual({
      kind: "errand",
      missionId,
      target: { messageId: MessageId.make("msg-9"), questionId: null, threadId: errandThreadId, waitingAt: null },
      threadId: errandThreadId,
    });

    const channelRow: InboxRow = {
      ...questRow,
      missionId: MissionId.make("gm-channel"),
      questionId: null,
    };
    expect(inboxDestinationOf(channelRow, ownerMissions)).toEqual({
      kind: "channel",
      outpostId,
    });
    expect(inboxTargetOf(channelRow)).toBeNull();
  });
});
