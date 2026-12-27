import { MissionId, ThreadId } from "@outlore/contracts";
import { createElement } from "react";
import { Pressable, Text, View } from "react-native";
import { describe, expect, it, vi } from "vitest";
import { QuestActions } from "../../src/conversation/questActions";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, mount, shows } from "../fixtures/mountedScreen";
import { press } from "../fixtures/standInPage";

// The menu places its list by measuring the window, which the stand-in page cannot: its actions are drawn as buttons.
vi.mock("../../src/ui/actionMenu", () => ({
  ActionMenu: ({ actions }: { actions: ReadonlyArray<{ label: string; onPress: () => void }> }) =>
    actions.map(({ label, onPress }) =>
      createElement(
        Pressable,
        { accessibilityLabel: label, accessibilityRole: "button", key: label, onPress },
        createElement(Text, null, label),
      ),
    ),
}));

// A sheet opens in its own layer over the window, which the stand-in page has none of.
vi.mock("../../src/ui/bottomSheet", () => ({
  BottomSheet: ({ children, title }: { children: unknown; title: string }) =>
    createElement(View, null, createElement(Text, null, `Sheet: ${title}`), children as never),
}));

describe("the answers switch in a quest's menu", () => {
  it("says in its own words that it could not be saved, whatever the conversation does next", async () => {
    const missionId = MissionId.make("quest");
    const threadId = ThreadId.make("thread");
    const host = await connectHeldHost();
    const detail = {
      mission: { id: missionId, ritual: null, state: "Resting", topThreadId: threadId },
      thread: { id: threadId, parentId: null, state: "Resting" },
      threads: [],
    };
    const shared: Array<Promise<unknown>> = [];
    const page = await mount(
      createElement(QuestActions, {
        act: (promise: Promise<unknown>) => Promise.resolve(void shared.push(promise)),
        client: host.client,
        detail: detail as never,
        ending: { isBusy: false, pending: null } as never,
        onSelect: () => {},
      }),
    );
    press(buttonOf(page, "Send answers to the Outpost"));
    press(buttonOf(page, "Send answers to the Outpost"));
    expect(host.sent()).toEqual(["SetQuestAnswers"]);
    await host.refuseAll();
    // Not through the conversation's shared action, whose later actions would drop this failure.
    expect(shared).toEqual([]);
    expect(shows(page, "Sheet: Send answers to the Outpost")).toBe(true);
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("sends the switch once, and says nothing once the host accepts", async () => {
    const missionId = MissionId.make("quest");
    const threadId = ThreadId.make("thread");
    const host = await connectHeldHost();
    const detail = {
      mission: { id: missionId, ritual: null, state: "Resting", topThreadId: threadId },
      thread: { id: threadId, parentId: null, state: "Resting" },
      threads: [],
    };
    const page = await mount(
      createElement(QuestActions, {
        act: () => Promise.resolve(),
        client: host.client,
        detail: detail as never,
        ending: { isBusy: false, pending: null } as never,
        onSelect: () => {},
      }),
    );
    press(buttonOf(page, "Send answers to the Outpost"));
    await host.confirmAll();
    expect(host.sent()).toEqual(["SetQuestAnswers"]);
    expect(shows(page, "Not now.")).toBe(false);
  });
});

describe("what a quest's heading does", () => {
  const mountQuest = async (state: "Resting" | "Fulfilled") => {
    const missionId = MissionId.make("quest");
    const threadId = ThreadId.make("thread");
    const host = await connectHeldHost();
    const ending = { isBusy: false, pending: null, run: (end: () => Promise<unknown>) => end(), start: vi.fn() };
    const onNewQuest = vi.fn();
    const page = await mount(
      createElement(QuestActions, {
        act: () => Promise.resolve(),
        client: host.client,
        detail: {
          mission: { id: missionId, isEmpty: false, ritual: null, state, topThreadId: threadId },
          thread: { id: threadId, parentId: null, state },
          threads: [],
        } as never,
        ending: ending as never,
        onNewQuest,
        onSelect: () => {},
      }),
    );
    return { ending, host, onNewQuest, page };
  };

  it("marks the quest done", async () => {
    const { ending, page } = await mountQuest("Resting");
    press(buttonOf(page, "Mark as done"));
    expect(ending.start).toHaveBeenCalledWith("Fulfilled");
  });

  it("takes the mark back", async () => {
    const { host, page } = await mountQuest("Fulfilled");
    press(buttonOf(page, "Mark as not done"));
    expect(host.sent()).toEqual(["ReopenMission"]);
  });

  it("archives the quest and starts another from its menu", async () => {
    const { ending, onNewQuest, page } = await mountQuest("Resting");
    press(buttonOf(page, "Archive quest"));
    expect(ending.start).toHaveBeenCalledWith("Archived");
    press(buttonOf(page, "New quest"));
    expect(onNewQuest).toHaveBeenCalledOnce();
  });
});
