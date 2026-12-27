import { MissionId, ThreadId } from "@outlore/contracts";
import { createElement } from "react";
import { Pressable, Text } from "react-native";
import { describe, expect, it, vi } from "vitest";
import { PhoneQuestActions } from "../../src/conversation/phoneQuestActions";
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
vi.mock("../../src/ui/bottomSheet", () => ({ BottomSheet: ({ children }: { children: unknown }) => children }));

describe("the answers switch in a narrow window's quest menu", () => {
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
      createElement(PhoneQuestActions, {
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
    expect(shows(page, "Not now.")).toBe(true);
  });
});
