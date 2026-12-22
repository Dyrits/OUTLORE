import { type ChannelRequestItem, type Message, MessageId, MissionId, ThreadId } from "@outlore/contracts";
import { act, createElement } from "react";
import { describe, expect, it } from "vitest";
import { ChannelRequestCard } from "../../src/conversation/channelRequests";
import { ForwardChoiceCard } from "../../src/conversation/forwardChoiceCard";
import { ListedErrand } from "../../src/conversation/paneThread";
import { QueuedMessageRow } from "../../src/conversation/queuedMessageRow";
import { QueuedMessageTray } from "../../src/conversation/queuedMessageTray";
import { ChatterNotices, DeleteThreadAction, QuestAnswersMenuButton } from "../../src/conversation/threadActions";
import { RestoreErrand } from "../../src/conversation/threadPanel";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount, shows } from "../fixtures/mountedScreen";
import { type PageElement, press, propsOf, type StandInPage, typeInto } from "../fixtures/standInPage";

// An owner's action in a conversation is sent once however fast it is pressed again, and a refusal is shown.

const noop = () => {};
const threadId = ThreadId.make("thread");
const missionId = MissionId.make("quest");

/** Presses the same element twice, as its label may change once the first press is on its way. */
const pressAgain = (element: PageElement) => {
  press(element);
  press(element);
};

/** The thing to press whose words include these, for a row drawn with more than its title. */
const rowOf = (page: StandInPage, words: string): PageElement => {
  const found = page.select((element) => "onClick" in propsOf(element) && element.textContent.includes(words))[0];
  if (found === undefined) throw new Error(`No row reads ${words}.`);
  return found;
};

describe("acting in a conversation", () => {
  it("answers a suggestion once", async () => {
    const host = await connectHeldHost();
    const suggestion = { id: "suggestion", matches: [], text: "Elsewhere." };
    const page = await mount(
      createElement(ForwardChoiceCard, { client: host.client, suggestion: suggestion as never }),
    );
    pressAgain(rowOf(page, "Keep it here"));
    expect(host.sent()).toEqual(["AnswerSuggestion"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("retries a failed turn from the channel once", async () => {
    const host = await connectHeldHost();
    const item = {
      _tag: "Failure",
      errandTitle: null,
      failure: "Boom.",
      missionId,
      questTitle: "Quest",
      threadId,
    } as unknown as ChannelRequestItem;
    const page = await mount(
      createElement(ChannelRequestCard, {
        client: host.client,
        isOffline: false,
        item,
        onOpenMission: noop,
        onRaiseBudget: noop,
      }),
    );
    pressAgain(buttonOf(page, "Retry"));
    expect(host.sent()).toEqual(["RetryThread"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("restores an archived errand once", async () => {
    const host = await connectHeldHost();
    const page = await mount(createElement(RestoreErrand, { client: host.client, threadId }));
    pressAgain(buttonOf(page, "Restore errand"));
    expect(host.sent()).toEqual(["RestoreThread"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("decides a chatter pause once", async () => {
    const host = await connectHeldHost();
    const notice = { count: 9, firstTitle: "One", id: "pause", secondTitle: "Two" };
    const page = await mount(createElement(ChatterNotices, { client: host.client, notices: [notice as never] }));
    pressAgain(buttonOf(page, "Stop both"));
    press(buttonOf(page, "Let them continue"));
    expect(host.sent()).toEqual(["ResolveChatter"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("flips a quest's answers once, and closes the menu once the host accepts", async () => {
    const host = await connectHeldHost();
    const mission = { id: missionId, ritual: null, state: "Resting" };
    const page = await mount(createElement(QuestAnswersMenuButton, { client: host.client, mission: mission as never }));
    press(buttonOf(page, "Quest options"));
    pressAgain(rowOf(page, "Send answers to the Outpost"));
    expect(host.sent()).toEqual(["SetQuestAnswers"]);
    await host.confirmAll();
    expect(shows(page, "✓ Send answers to the Outpost")).toBe(false);
  });

  it("deletes a subtree once, and still says so when its button has gone by then", async () => {
    const preview = { confirmation: "yes", descendantCount: 0, isMission: false, runningCount: 0 };
    const host = await connectHeldHost({ reads: { PreviewDeletion: preview } });
    let deleted = 0;
    const page = await mount(
      createElement(DeleteThreadAction, {
        client: host.client,
        onDeleted: () => {
          deleted += 1;
        },
        threadId,
      }),
    );
    press(buttonOf(page, "Delete"));
    await host.confirmAll();
    pressAgain(buttonOf(page, "Delete permanently"));
    expect(host.sent()).toEqual(["DeleteThread"]);
    page.render(null);
    await host.confirmAll();
    expect(deleted).toBe(1);
  });

  it("asks again after a refused deletion", async () => {
    const preview = { confirmation: "yes", descendantCount: 0, isMission: false, runningCount: 0 };
    const host = await connectHeldHost({ reads: { PreviewDeletion: preview } });
    const page = await mount(createElement(DeleteThreadAction, { client: host.client, onDeleted: noop, threadId }));
    press(buttonOf(page, "Delete"));
    await host.confirmAll();
    press(buttonOf(page, "Delete permanently"));
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
    expect(shows(page, "Delete permanently")).toBe(false);
  });

  it("removes a queued message once, and keeps an edit open while it is refused", async () => {
    const answers: Array<{ reject: (reason: Error) => void; resolve: () => void }> = [];
    const calls: string[] = [];
    const held = (name: string) => () => {
      calls.push(name);
      return new Promise<void>((resolve, reject) => answers.push({ reject, resolve }));
    };
    const message = {
      id: MessageId.make("message"),
      isDelivered: false,
      isQueued: true,
      sender: "user",
      text: "Later.",
    } as unknown as Message;
    const page = await mount(
      createElement(QueuedMessageRow, {
        isInTurn: false,
        message,
        onEdit: held("edit"),
        onInterrupt: held("interrupt"),
        onRemove: held("remove"),
        onSteer: held("steer"),
        onUnsteer: held("unsteer"),
        position: 1,
      }),
    );
    pressAgain(buttonOf(page, "Remove queued message"));
    expect(calls).toEqual(["remove"]);
    await act(async () => answers[0]?.resolve());
    press(buttonOf(page, "Edit queued message"));
    typeInto(fieldOf(page, "Queued message text"), "Sooner.");
    press(buttonOf(page, "Save changes"));
    await act(async () => answers[1]?.reject(new Error("Not now.")));
    expect(shows(page, "Not now.")).toBe(true);
    press(buttonOf(page, "Save changes"));
    expect(shows(page, "Not now.")).toBe(false);
    await act(async () => answers[2]?.resolve());
    expect(shows(page, "Save changes")).toBe(false);
  });

  it("clears the queue once, tries every message and shows the first refusal", async () => {
    const answers: Array<(reason: Error) => void> = [];
    const removed: string[] = [];
    const queued = (id: string) =>
      ({ id: MessageId.make(id), isDelivered: false, isQueued: true, sender: "user", text: id }) as unknown as Message;
    const page = await mount(
      createElement(QueuedMessageTray, {
        isInTurn: false,
        messages: [queued("first"), queued("second")],
        onEdit: async () => {},
        onInterrupt: async () => {},
        onRemove: (id) => {
          removed.push(id);
          return new Promise<void>((_resolve, reject) => answers.push(reject));
        },
        onSteer: async () => {},
        onUnsteer: async () => {},
      }),
    );
    pressAgain(buttonOf(page, "Clear all queued messages"));
    expect(removed).toEqual(["first"]);
    await act(async () => answers[0]?.(new Error("Not the first.")));
    await act(async () => answers[1]?.(new Error("Not the second.")));
    expect(removed).toEqual(["first", "second"]);
    expect(shows(page, "Not the first.")).toBe(true);
    expect(shows(page, "Not the second.")).toBe(false);
  });

  it("marks a listed errand done once", async () => {
    const host = await connectHeldHost();
    const thread = {
      id: threadId,
      isEmpty: false,
      isOpenedByAgent: false,
      lastActivityAt: 1_000,
      lastExchange: null,
      replyCount: 0,
      shownState: "Resting",
      state: "Resting",
      title: "Errand",
      waitingCount: 0,
    };
    const page = await mount(
      createElement(ListedErrand, { client: host.client, onOpen: noop, thread: thread as never }),
    );
    pressAgain(buttonOf(page, "Mark as done: Errand"));
    expect(host.sent()).toEqual(["MarkThreadDone"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });
});
