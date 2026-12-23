import { type MissionDetail, type MissionSummary, type Request, RitualId, type ThreadId } from "@outlore/contracts";
import { createElement, useState } from "react";
import { Pressable, View } from "react-native";
import { describe, expect, it } from "vitest";
import { Conversation } from "../../src/conversation/conversation";
import type { ServiceClient } from "../../src/foundation/client";
import { calm, errandOne, errandTwo, noop, reads } from "../fixtures/columnHostFixtures";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, mount } from "../fixtures/mountedScreen";
import { press, type StandInPage } from "../fixtures/standInPage";

const runsDaily: MissionSummary["ritual"] = {
  id: RitualId.make("ritual"),
  isOn: true,
  lastRunAt: null,
  lastRunState: null,
  nextRunAt: null,
  originMissionId: null,
  schedule: { _tag: "Daily", time: "07:00" },
};

const saying = (key: string, text: string): MissionDetail => ({
  ...(reads[key] as MissionDetail),
  handovers: [{ at: 1, id: text, text }],
});
const quest = saying("calm|", "From the quest");
const errand = saying("calm|errand-one", "From the errand");

const reading = (page: StandInPage, text: string) =>
  page.select((element) => (element.textContent ?? "").includes(text)).length > 0;

/** A quest's conversation on a phone, with a button that selects each of its errands. */
function Quest({ client }: { client: ServiceClient }) {
  const [selected, setSelected] = useState<ThreadId | null>(null);
  return createElement(
    View,
    null,
    createElement(Pressable, { accessibilityLabel: "Open the errand", onPress: () => setSelected(errandOne.id) }),
    createElement(Pressable, { accessibilityLabel: "Open the other errand", onPress: () => setSelected(errandTwo.id) }),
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

const readsTheQuest = (request: Request) =>
  request._tag === "ReadMission" && request.threadId !== errandOne.id && request.threadId !== errandTwo.id;
const readsAnErrand = (request: Request) => request._tag === "ReadMission" && !readsTheQuest(request);

describe("changing thread in a quest on a phone", () => {
  const open = async (first: MissionDetail = quest) => {
    const results: Record<string, unknown> = { ReadMission: first };
    const host = await connectHeldHost({ reads: { ReadThreadAnchors: [] }, results });
    const page = await mount(createElement(Quest, { client: host.client }));
    await host.confirmWhere(readsTheQuest);
    return { host, page, results };
  };

  it("keeps the thread before on screen until the new one has answered", async () => {
    const { host, page, results } = await open();
    press(buttonOf(page, "Open the errand"));
    expect(reading(page, "From the quest")).toBe(true);
    results.ReadMission = errand;
    await host.confirmWhere(readsAnErrand);
    expect(reading(page, "From the errand")).toBe(true);
    expect(reading(page, "From the quest")).toBe(false);
  });

  it("keeps the thread before up to date while the new one loads", async () => {
    const { host, page, results } = await open();
    press(buttonOf(page, "Open the errand"));
    results.ReadMission = saying("calm|", "Later from the quest");
    await host.pushChange();
    await host.confirmWhere(readsTheQuest);
    expect(reading(page, "Later from the quest")).toBe(true);
  });

  it("keeps a Ritual on its own screen while one of its runs loads", async () => {
    const { host, page } = await open({ ...quest, mission: { ...quest.mission, ritual: runsDaily } });
    // A Ritual's screen reads its thread itself, once the quest says it is one.
    await host.confirmWhere(readsTheQuest);
    expect(reading(page, "Errands ▾")).toBe(false);
    press(buttonOf(page, "Open the errand"));
    expect(reading(page, "From the quest")).toBe(true);
    expect(reading(page, "Errands ▾")).toBe(false);
  });

  it("drops it when the new thread cannot be read, also while the next one loads", async () => {
    const { host, page } = await open();
    press(buttonOf(page, "Open the errand"));
    await host.refuseAll();
    expect(reading(page, "From the quest")).toBe(false);
    expect(reading(page, "Not now.")).toBe(true);
    press(buttonOf(page, "Open the other errand"));
    expect(reading(page, "From the quest")).toBe(false);
  });
});
