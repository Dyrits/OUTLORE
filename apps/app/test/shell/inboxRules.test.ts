import { type InboxRow, MessageId, MissionId, QuestionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  inboxDestinationOf,
  inboxLabelOf,
  inboxSectionsOf,
  inboxSubtitleOf,
  inboxSummaryOf,
  inboxTargetOf,
  inboxToneOf,
} from "../../src/shell/inboxRules";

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

const questionRow: InboxRow = {
  at: 100,
  count: 1,
  kind: "Question",
  messageId: null,
  missionId: MissionId.make("m1"),
  outpostId: WorkspaceId.make("w1"),
  questionId: QuestionId.make("q1"),
  suggestionId: null,
  targetKind: "Quest",
  threadId: ThreadId.make("t1"),
  title: "Deploy",
};
const unreadRow: InboxRow = { ...questionRow, kind: "Unread", questionId: null, threadId: ThreadId.make("t2") };
const failureRow: InboxRow = { ...questionRow, kind: "Failure", questionId: null, threadId: ThreadId.make("t3") };

describe("grouping and describing Inbox rows", () => {
  it("maps every InboxRowKind to its urgency tone", () => {
    expect(inboxToneOf("Failure")).toBe("danger");
    expect(inboxToneOf("MissingFolder")).toBe("danger");
    expect(inboxToneOf("Question")).toBe("warning");
    expect(inboxToneOf("Suggestion")).toBe("warning");
    expect(inboxToneOf("BudgetHold")).toBe("warning");
    expect(inboxToneOf("ChatterHold")).toBe("warning");
    expect(inboxToneOf("Unread")).toBe("accent");
  });

  it("groups the rows that need the owner before the unread rows", () => {
    expect(inboxSectionsOf([unreadRow, questionRow, failureRow])).toEqual([
      { kind: "attention", rows: [questionRow, failureRow], title: "Needs you" },
      { kind: "unread", rows: [unreadRow], title: "Unread" },
    ]);
  });

  it("omits a section that holds no row", () => {
    expect(inboxSectionsOf([])).toEqual([]);
    expect(inboxSectionsOf([unreadRow]).map((section) => section.title)).toEqual(["Unread"]);
  });

  it("says under a row's title where the row leads", () => {
    expect(inboxSubtitleOf({ targetKind: "Channel" }, "Borderlands")).toBe("Channel");
    expect(inboxSubtitleOf({ targetKind: "Quest" }, "Outlore")).toBe("Outlore");
    expect(inboxSubtitleOf({ targetKind: "Errand" }, "Outlore")).toBe("Errand in Outlore");
  });

  it("counts what needs the owner and the unread conversations in the header", () => {
    expect(inboxSummaryOf([questionRow])).toBe("1 needs you");
    expect(inboxSummaryOf([questionRow, failureRow])).toBe("2 need you");
    expect(inboxSummaryOf([unreadRow])).toBe("1 unread conversation");
    expect(inboxSummaryOf([questionRow, unreadRow, unreadRow])).toBe("1 needs you, 2 unread conversations");
  });

  it("gives the header no count while the Inbox is empty", () => {
    expect(inboxSummaryOf([])).toBeNull();
  });
});
