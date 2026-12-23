import { type MissionDetail, type MissionSummary, RitualId, type ThreadId } from "@outlore/contracts";
import { createElement, useState } from "react";
import { Pressable, Text } from "react-native";
import { describe, expect, it, vi } from "vitest";
import { Conversation } from "../../src/conversation/conversation";
import type { ServiceClient } from "../../src/foundation/client";
import { calm, errandOne, reads } from "../fixtures/columnHostFixtures";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, mount, shows } from "../fixtures/mountedScreen";
import { press } from "../fixtures/standInPage";

// The pane stands in for itself: what matters here is which thread is on screen.
vi.mock("../../src/conversation/threadPane", () => ({
  ThreadPane: ({ detail }: { detail: { thread: { id: string } } }) =>
    createElement(Text, null, `pane ${detail.thread.id}`),
}));

vi.mock("../../src/conversation/paneThread", () => ({
  PaneThread: ({ threadId }: { threadId: string }) => createElement(Text, null, `ritual ${threadId}`),
}));

const noop = () => {};
const runsDaily: MissionSummary["ritual"] = {
  id: RitualId.make("ritual"),
  isOn: true,
  lastRunAt: null,
  lastRunState: null,
  nextRunAt: null,
  originMissionId: null,
  schedule: { _tag: "Daily", time: "07:00" },
};

/** A quest's conversation on a phone, with a button that selects one of its errands. */
function Quest({ client }: { client: ServiceClient }) {
  const [selected, setSelected] = useState<ThreadId | null>(null);
  return createElement(
    Pressable,
    { accessibilityLabel: "Open the errand", onPress: () => setSelected(errandOne.id) },
    createElement(Conversation, {
      client,
      missionId: calm.id,
      onBack: noop,
      onOpenMission: noop,
      onSelectThread: noop,
      onSetDetails: noop,
      selectedThreadId: selected,
    }),
  );
}

describe("changing thread in a quest on a phone", () => {
  const open = async (first: unknown = reads["calm|"]) => {
    const results: Record<string, unknown> = { ReadMission: first };
    const host = await connectHeldHost({ results });
    const page = await mount(createElement(Quest, { client: host.client }));
    await host.confirmAll();
    return { host, page, results };
  };

  it("keeps the thread before on screen until the new one has answered", async () => {
    const { host, page, results } = await open();
    expect(shows(page, "pane top-calm")).toBe(true);
    press(buttonOf(page, "Open the errand"));
    expect(shows(page, "pane top-calm")).toBe(true);
    results.ReadMission = reads["calm|errand-one"];
    await host.confirmAll();
    expect(shows(page, "pane errand-one")).toBe(true);
    expect(shows(page, "pane top-calm")).toBe(false);
  });

  it("keeps a Ritual on its own screen while one of its runs loads", async () => {
    const ritual = reads["calm|"] as MissionDetail;
    const { page } = await open({ ...ritual, mission: { ...ritual.mission, ritual: runsDaily } });
    expect(shows(page, "ritual top-calm")).toBe(true);
    press(buttonOf(page, "Open the errand"));
    expect(shows(page, "ritual top-calm")).toBe(true);
    expect(shows(page, "pane top-calm")).toBe(false);
  });

  it("drops it when the new thread cannot be read", async () => {
    const { host, page } = await open();
    press(buttonOf(page, "Open the errand"));
    await host.refuseAll();
    expect(shows(page, "pane top-calm")).toBe(false);
    expect(shows(page, "Not now.")).toBe(true);
  });
});
