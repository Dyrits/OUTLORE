import { MissionId, ThreadId } from "@outlore/contracts";
import { act, createElement, Fragment } from "react";
import { Dimensions } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lastOutpostStorageKey } from "../../../src/shell/lastOutpost";
import type { StageProps } from "../../../src/shell/stage";
import { type StageKind, stageFrameIdOf } from "../../../src/shell/stage/stageSlot";
import { flush } from "../../fixtures/fakeRealmHost";
import {
  busy,
  calm,
  channelRequests,
  connectHost,
  errandOne,
  prime,
  reads,
  requestsOf,
  shelved,
  stageElementOf,
  wideWindow,
} from "../../fixtures/stageFixtures";
import { createStandInPage, type PageElement, press, typeInto } from "../../fixtures/standInPage";

// What stands on the stage (realm-workspaces, CHG-1088): the Outpost's channel, and one panel on the right that lists the
// quests, opens one in place, and says what is known about what is in view. Its rules are in stageRules.test.ts.

// A menu opens in a layer of its own, which the stand-in page cannot draw: here its actions stand beside its button.
vi.mock("../../../src/ui/actionMenu", async () => {
  const { createElement, Fragment, useState } = await import("react");
  const { Pressable, Text } = await import("react-native");
  type Action = { readonly label: string; readonly onPress: () => void };
  return {
    ActionMenu: ({ accessibilityLabel, actions }: { accessibilityLabel: string; actions: ReadonlyArray<Action> }) => {
      const [isOpen, setOpen] = useState(false);
      const items = actions.map((action) =>
        createElement(
          Pressable,
          {
            accessibilityRole: "menuitem",
            key: action.label,
            onPress: () => {
              setOpen(false);
              action.onPress();
            },
          },
          createElement(Text, null, action.label),
        ),
      );
      const button = createElement(Pressable, {
        accessibilityLabel,
        accessibilityRole: "button",
        onPress: () => setOpen(!isOpen),
      });
      return createElement(Fragment, null, button, isOpen && items);
    },
  };
});

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** Mounts the stage on a stand-in page, keeping what it asks of the window. */
const mountStage = async ({ unread }: { readonly unread?: MissionId } = {}) => {
  Dimensions.set({ window: wideWindow });
  const { client } = await connectHost();
  const read = [calm, busy, shelved].filter((mission) => mission.id !== unread).flatMap(requestsOf);
  await prime(client, [...channelRequests, ...read]);
  const page = createStandInPage();
  cleanups.push(() => {
    page.unmount();
    client.close();
  });
  const asked: { channels: Array<unknown>; missions: Array<unknown>; threads: Array<unknown> } = {
    channels: [],
    missions: [],
    threads: [],
  };
  const settle = () =>
    act(async () => {
      await flush();
    });
  const draw = async (overrides: Partial<StageProps> = {}) => {
    page.render(
      stageElementOf(client, {
        onOpenChannel: (listing) => asked.channels.push(listing),
        onOpenMission: (id) => asked.missions.push(id),
        onOpenThread: (threadId) => asked.threads.push(threadId),
        ...overrides,
      }),
    );
    await settle();
  };
  const paneOf = (kind: StageKind) => page.byId(stageFrameIdOf(kind));
  const buttonsIn = (kind: StageKind) =>
    paneOf(kind)
      ?.elements()
      .filter((element) => ["button", "tab"].includes(element.getAttribute("role") ?? "") && !element.isHidden) ?? [];
  /** A button or tab of a pane by its label, or by its words when it has none. */
  const named = (kind: StageKind, name: string): PageElement | undefined =>
    buttonsIn(kind).find((element) => (element.getAttribute("aria-label") ?? element.textContent) === name);
  const pressNamed = async (kind: StageKind, name: string) => {
    const button = named(kind, name);
    if (button === undefined) throw new Error(`No button "${name}" is drawn in the ${kind}.`);
    press(button);
    await settle();
  };
  /** Adds a tab through the panel's plus, whose menu stands outside the panes. */
  const addTab = async (name: string) => {
    await pressNamed("panel", "Add to the panel");
    const item = page
      .select((element) => element.getAttribute("role") === "menuitem")
      .find((element) => element.textContent === name);
    if (item === undefined) throw new Error(`The menu offers no "${name}".`);
    press(item);
    await settle();
  };
  /** The panes in sight, in the order the page draws them. */
  const shown = () =>
    page
      .select((element) => /^stage-(channel|panel)$/.test(element.id) && !element.isHidden)
      .map((element) => element.id.slice("stage-".length));
  const messageBoxOf = (kind: StageKind) =>
    paneOf(kind)
      ?.elements()
      .find((element) => element.tagName === "TEXTAREA");
  /** The companion chip of a pane's composer, which names its model. */
  const chipOf = (kind: StageKind) =>
    buttonsIn(kind).find((element) => (element.getAttribute("aria-label") ?? "").endsWith("Companion (model)"));
  const pressOn = async (element: PageElement) => {
    press(element);
    await settle();
  };
  /** Takes the stage away, as a window made narrow does. */
  const leave = async () => {
    page.render(createElement(Fragment));
    await settle();
  };
  return { addTab, asked, chipOf, draw, leave, messageBoxOf, named, paneOf, pressNamed, pressOn, shown };
};

describe("the stage", () => {
  it("shows the channel with the panel listing the Outpost's quests, and no tabs over the channel", async () => {
    const stage = await mountStage();
    await stage.draw();
    expect(stage.shown()).toEqual(["channel", "panel"]);
    expect(stage.paneOf("panel")?.textContent).toContain("Quest calm");
    expect(stage.named("channel", "History")).toBeUndefined();
    expect(stage.named("panel", "Back to the quests")).toBeUndefined();
    expect(stage.named("panel", "Add to the panel")).toBeDefined();
  });

  it("opens a quest in the panel and keeps the channel mounted with what was typed in it", async () => {
    const stage = await mountStage();
    await stage.draw();
    const channelBox = stage.messageBoxOf("channel");
    if (channelBox === undefined) throw new Error("The channel drew no message box.");
    typeInto(channelBox, "words for the channel");

    await stage.draw({ missionId: calm.id, openCount: 1 });
    expect(stage.shown()).toEqual(["channel", "panel"]);
    expect(stage.paneOf("panel")?.textContent).toContain("Quest calm");
    expect(stage.named("panel", "Missives")).toBeUndefined();

    await stage.draw({ missionId: busy.id, openCount: 2 });
    expect(stage.paneOf("panel")?.textContent).toContain("Quest busy");
    await stage.draw();
    expect(stage.messageBoxOf("channel")).toBe(channelBox);
    expect(channelBox.value).toBe("words for the channel");
  });

  it("goes back from a quest to the list, and from an errand to its quest", async () => {
    const stage = await mountStage();
    await stage.draw({ missionId: calm.id, openCount: 1 });
    await stage.pressNamed("panel", "Back to the quests");
    expect(stage.asked.channels).toEqual([{ id: "outpost-a", name: "Outpost A" }]);

    await stage.draw({ missionId: calm.id, openCount: 1, openThread: errandOne.id });
    expect(stage.paneOf("panel")?.textContent).toContain("Errand one");
    await stage.pressNamed("panel", "Back to the quest");
    expect(stage.asked.threads).toEqual([null]);
  });

  it("keeps what is typed for the quest's Journal while an errand of the quest is opened", async () => {
    const stage = await mountStage();
    await stage.draw({ missionId: calm.id, openCount: 1 });
    await stage.addTab("Journal");
    const box = () =>
      stage
        .paneOf("panel")
        ?.elements()
        .find((element) => element.getAttribute("aria-label") === "New entry");
    const typed = box();
    if (typed === undefined) throw new Error("The Journal drew no box for a new entry.");
    typeInto(typed, "half a thought");
    await stage.draw({ errandOpenCount: 1, missionId: calm.id, openCount: 1, openThread: errandOne.id });
    await stage.pressNamed("panel", "Journal");
    expect(box()?.value).toBe("half a thought");
  });

  it("hides the panel until the owner asks for it or opens a quest", async () => {
    const stage = await mountStage();
    await stage.draw();
    await stage.pressNamed("panel", "Hide the panel");
    expect(stage.shown()).toEqual(["channel"]);
    await stage.pressNamed("channel", "Show the panel");
    expect(stage.shown()).toEqual(["channel", "panel"]);

    await stage.pressNamed("panel", "Hide the panel");
    await stage.draw({ missionId: calm.id, openCount: 1 });
    expect(stage.shown()).toEqual(["channel", "panel"]);

    // Closing the quest resets its counts, which is no opening.
    await stage.pressNamed("panel", "Hide the panel");
    await stage.draw({ channelRequest: { isPointingAtChannel: false } });
    expect(stage.shown()).toEqual(["channel"]);
    await stage.draw({ errandOpenCount: 1, missionId: calm.id, openCount: 1, openThread: errandOne.id });
    expect(stage.shown()).toEqual(["channel", "panel"]);
  });

  it("keeps a hidden panel hidden when the window is made narrow and wide again", async () => {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    cleanups.push(() => vi.unstubAllGlobals());
    const stage = await mountStage();
    await stage.draw({ missionId: calm.id, openCount: 1 });
    await stage.pressNamed("panel", "Hide the panel");
    await stage.leave();
    await stage.draw({ missionId: calm.id, openCount: 1 });
    expect(stage.shown()).toEqual(["channel"]);

    await stage.leave();
    await stage.draw({ missionId: busy.id, openCount: 2 });
    expect(stage.shown()).toContain("panel");
  });

  it("remembers the Outpost it stands on, for the wide window's Home to open on", async () => {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    cleanups.push(() => vi.unstubAllGlobals());
    const stage = await mountStage();
    await stage.draw();
    expect(stored.get(lastOutpostStorageKey)).toContain('"outpostId":"outpost-a"');
  });

  it("stands on the open quest's Outpost when the window lists no channel", async () => {
    const stage = await mountStage();
    await stage.draw({ listedChannel: undefined, missionId: calm.id, openCount: 1 });
    expect(stage.paneOf("channel")?.textContent).toContain("Outpost A");
    expect(stage.paneOf("channel")?.textContent).not.toContain("Borderlands");
  });

  it("keeps a way back to the list, and a retry, where the quest's conversation cannot be read", async () => {
    const answered = reads["busy|top-busy"];
    delete reads["busy|top-busy"];
    try {
      const stage = await mountStage({ unread: busy.id });
      await stage.draw({ missionId: busy.id, openCount: 1 });
      expect(stage.named("panel", "Back to the quests")).toBeDefined();
      expect(stage.named("panel", "Retry")).toBeDefined();
    } finally {
      reads["busy|top-busy"] = answered as (typeof reads)[string];
    }
  });

  it("gives an expanded panel's room back when the channel is asked for, not on the panel's own way back", async () => {
    const stage = await mountStage();
    await stage.draw({ missionId: calm.id, openCount: 1 });
    await stage.pressNamed("panel", "Expand the panel");
    await stage.pressNamed("panel", "Back to the quests");
    await stage.draw({ channelRequest: { isPointingAtChannel: false } });
    expect(stage.shown()).toEqual(["panel"]);
    await stage.draw({ channelRequest: { isPointingAtChannel: false } });
    expect(stage.shown()).toEqual(["channel", "panel"]);
  });

  it("keeps a way back to the channel's conversation from the companions its composer opens", async () => {
    const stage = await mountStage();
    await stage.draw();
    expect(stage.named("channel", "Missives")).toBeUndefined();
    const chip = stage.chipOf("channel");
    if (chip === undefined) throw new Error("The channel's composer drew no companion chip.");
    await stage.pressOn(chip);
    expect(stage.named("channel", "Missives")).toBeDefined();
    await stage.pressNamed("channel", "Missives");
    expect(stage.messageBoxOf("channel")).toBeDefined();
    expect(stage.named("channel", "Missives")).toBeUndefined();
  });

  it("gives the panel the whole stage, and gives the channel its room back", async () => {
    const stage = await mountStage();
    await stage.draw();
    await stage.pressNamed("panel", "Expand the panel");
    expect(stage.shown()).toEqual(["panel"]);
    await stage.pressNamed("panel", "Shrink the panel");
    expect(stage.shown()).toEqual(["channel", "panel"]);
  });

  it("adds the channel's History as a tab from the plus, and closes it again", async () => {
    const stage = await mountStage();
    await stage.draw();
    expect(stage.named("panel", "Details")).toBeUndefined();
    await stage.addTab("History");
    expect(stage.named("panel", "History")?.getAttribute("aria-selected")).toBe("true");
    expect(stage.paneOf("panel")?.textContent).toContain("Quest busy");
    await stage.pressNamed("panel", "Close History");
    expect(stage.named("panel", "History")).toBeUndefined();
    expect(stage.named("panel", "Quests")?.getAttribute("aria-selected")).toBe("true");
  });

  it("shows the open quest's errands under Details, and opens one in the Quests tab", async () => {
    const stage = await mountStage();
    await stage.draw({ missionId: calm.id, openCount: 1 });
    await stage.pressNamed("panel", "Details");
    const panel = () => stage.paneOf("panel")?.textContent ?? "";
    expect(panel()).toContain("Errand one");
    expect(panel()).toContain("Errand two");
  });

  it("goes back to the quest once its open errand is gone, and to the list once the quest is", async () => {
    const stage = await mountStage();
    await stage.draw({ missionId: calm.id, openCount: 1, openThread: ThreadId.make("errand-gone") });
    expect(stage.asked.threads).toEqual([null]);

    await stage.draw({ missionId: MissionId.make("quest-gone"), openCount: 2 });
    expect(stage.asked.channels).toContainEqual({ id: "outpost-a", name: "Outpost A" });
  });

  it("says an archived quest is archived, and shows why it could not be restored", async () => {
    const stage = await mountStage();
    await stage.draw({ missionId: shelved.id, openCount: 1 });
    const panel = () => stage.paneOf("panel");
    expect(panel()?.textContent).toContain("This quest is archived.");
    await stage.pressNamed("panel", "Restore");
    expect(panel()?.textContent).toContain("No answer for ReopenMission.");
  });

  it("keeps what was typed in a quest's box under Details and under an errand", async () => {
    const stage = await mountStage();
    await stage.draw({ missionId: calm.id, openCount: 1 });
    const box = stage.messageBoxOf("panel");
    if (box === undefined) throw new Error("The quest drew no message box.");
    typeInto(box, "words for the quest");

    await stage.pressNamed("panel", "Details");
    await stage.pressNamed("panel", "Quests");
    expect(stage.messageBoxOf("panel")).toBe(box);

    await stage.draw({ errandOpenCount: 1, missionId: calm.id, openCount: 1, openThread: errandOne.id });
    await stage.draw({ errandOpenCount: 1, missionId: calm.id, openCount: 1 });
    expect(box.value).toBe("words for the quest");
    expect(box.isHidden).toBe(false);
  });

  it("keeps an added tab while a quest is opened from it, and after the stage is left", async () => {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    cleanups.push(() => vi.unstubAllGlobals());
    const stage = await mountStage();
    await stage.draw();
    await stage.addTab("History");
    await stage.draw({ missionId: busy.id, openCount: 1 });
    expect(stage.named("panel", "Quests")?.getAttribute("aria-selected")).toBe("true");
    await stage.pressNamed("panel", "History");
    expect(stage.paneOf("panel")?.textContent).toContain("Quest busy");
    await stage.leave();
    await stage.draw();
    expect(stage.named("panel", "History")).toBeDefined();
  });

  it("shows the quest list again when the channel is asked for from another tab", async () => {
    const stage = await mountStage();
    await stage.draw();
    await stage.addTab("Rituals");
    await stage.draw({ channelRequest: { isPointingAtChannel: false } });
    expect(stage.named("panel", "Quests")?.getAttribute("aria-selected")).toBe("true");
    expect(stage.paneOf("panel")?.textContent).toContain("Quest calm");
  });
});
