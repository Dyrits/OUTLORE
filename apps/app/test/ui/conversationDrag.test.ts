import { describe, expect, it } from "vitest";
import {
  conversationDragType,
  conversationOfPayload,
  conversationPayloadOf,
  dragCarriesConversation,
} from "../../src/ui/conversationDragTypes";

describe("what a dragged conversation carries", () => {
  it("gives back the quest and the thread it was picked up with", () => {
    const payload = conversationPayloadOf({ missionId: "quest-1", threadId: "thread-9" });
    expect(conversationOfPayload(payload)).toEqual({ missionId: "quest-1", threadId: "thread-9" });
  });

  it("gives back no quest for a conversation picked up where the open quest is the only one it can belong to", () => {
    const payload = conversationPayloadOf({ missionId: null, threadId: "thread-9" });
    expect(conversationOfPayload(payload)).toEqual({ missionId: null, threadId: "thread-9" });
  });

  it("reads nothing from an empty or a thread-less payload", () => {
    expect(conversationOfPayload("")).toBeNull();
    expect(conversationOfPayload("quest-1\n")).toBeNull();
    expect(conversationOfPayload("thread-9")).toBeNull();
  });
});

describe("telling a dragged conversation from another drag", () => {
  it("takes a drag for a conversation only when it lists the conversation type", () => {
    expect(dragCarriesConversation(["text/plain", conversationDragType])).toBe(true);
    expect(dragCarriesConversation(["application/x-outlore-pane"])).toBe(false);
    expect(dragCarriesConversation([])).toBe(false);
  });
});
