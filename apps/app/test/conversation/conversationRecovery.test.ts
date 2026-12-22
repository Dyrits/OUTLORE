import { ThreadId, type ThreadView } from "@outlore/contracts";
import { createElement } from "react";
import { Text, View } from "react-native";
import { describe, expect, it } from "vitest";
import { ConversationFailure } from "../../src/conversation/conversationFeed";
import { useThreadConversation } from "../../src/conversation/useThreadConversation";
import type { ServiceClient } from "../../src/foundation/client";
import { connectHeldHost } from "../fixtures/heldHost";
import { mount, pressTwice, shows } from "../fixtures/mountedScreen";

const threadId = ThreadId.make("thread");
const thread = {
  actions: { canOpenBeneath: false, canResume: false, canRetry: true, canStop: false, isInTurn: false },
  blocker: null,
  failure: "Boom.",
  id: threadId,
  state: "Resting",
} as unknown as ThreadView;

/** The failed turn's notice wired to a conversation, with the line where the conversation shows a refusal. */
function FailedTurn({ client }: { client: ServiceClient }) {
  const conversation = useThreadConversation(client, null, threadId, null, {
    isChronicler: false,
    outpostPath: null,
    viewing: null,
  });
  return createElement(
    View,
    null,
    createElement(ConversationFailure, { client, conversation, thread }),
    createElement(Text, null, conversation.actionError),
  );
}

describe("retrying a failed turn from its conversation", () => {
  it("retries once however fast it is pressed, and shows a refusal", async () => {
    const host = await connectHeldHost();
    const page = await mount(createElement(FailedTurn, { client: host.client }));
    pressTwice(page, "Retry");
    expect(host.sent().filter((tag) => tag === "RetryThread")).toEqual(["RetryThread"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });
});
