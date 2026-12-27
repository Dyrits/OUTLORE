import { MissionId, type MissionSummary, WorkspaceId } from "@outlore/contracts";
import { act, createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { outpostArchivedNotice } from "../../src/rituals/ritualCard";
import { ChannelRituals } from "../../src/shell/channelRituals";
import {
  connectListHost,
  listedOutpostId,
  listedQuestOf,
  listedRitualOf,
  rowsOf,
  settle,
  wholeRitualOf,
} from "../fixtures/channelListHost";
import { buttonOf, mount, shows } from "../fixtures/mountedScreen";
import { type PageElement, press, propsOf, type StandInPage } from "../fixtures/standInPage";

const ritualsScreen = async (
  missions: ReadonlyArray<MissionSummary>,
  rituals: ReadonlyArray<unknown>,
  {
    isTouch = false,
    onOpen = () => {},
    results = {},
  }: { isTouch?: boolean; onOpen?: (id: MissionId) => void; results?: Record<string, unknown> } = {},
) => {
  const host = await connectListHost(missions, rituals, results);
  const page = await mount(
    createElement(ChannelRituals, { client: host.client, isTouch, onOpen, outpostId: listedOutpostId }),
  );
  await settle();
  return { host, page };
};

/** The checkbox inside the web's switch called `label`. */
const switchOf = (page: StandInPage, label: string): PageElement => {
  const found = page.select((element) => "onChange" in propsOf(element) && propsOf(element)["aria-label"] === label)[0];
  if (found === undefined) throw new Error(`No switch is labelled ${label}.`);
  return found;
};

/** Switches it as a press on the web does, which its change handler reads off the checkbox. */
const switchTo = (page: StandInPage, label: string, isOn: boolean) => {
  const handler = propsOf(switchOf(page, label)).onChange as (event: unknown) => void;
  act(() => handler({ nativeEvent: { target: { checked: isOn } }, target: { checked: isOn } }));
};

describe("the channel's Rituals list", () => {
  it("reads each Ritual's schedule and last run, and leaves quests and other Outposts' Rituals out", async () => {
    const elsewhere = listedRitualOf("far", { workspaceId: WorkspaceId.make("outpost-b") });
    const missions = [listedRitualOf("dawn"), listedQuestOf("apple"), elsewhere];
    const { page } = await ritualsScreen(missions, [wholeRitualOf("dawn")]);
    expect(rowsOf(page, "Ritual: ")).toEqual(["Ritual: Quest dawn, Every day at 07:00, not run yet"]);
    expect(shows(page, "No Rituals yet.")).toBe(false);
  });

  it("says that a Ritual waiting on the owner needs them", async () => {
    const { page } = await ritualsScreen([listedRitualOf("dawn", { state: "Attention" })], [wholeRitualOf("dawn")]);
    expect(rowsOf(page, "Ritual: ")).toEqual(["Ritual: Quest dawn, Every day at 07:00, needs you"]);
  });

  it("shows the schedule and how the last run went, and opens the Ritual of the pressed row", async () => {
    const onOpen = vi.fn();
    const failed = listedRitualOf("dawn", {});
    const ritual = { ...failed.ritual, lastRunAt: Date.now() - 2 * 3_600_000, lastRunState: "Failed" as const };
    const { page } = await ritualsScreen([{ ...failed, ritual } as MissionSummary], [wholeRitualOf("dawn")], {
      onOpen,
    });
    expect(shows(page, "Every day at 07:00")).toBe(true);
    expect(shows(page, "failed 2h ago")).toBe(true);
    press(buttonOf(page, "Ritual: Quest dawn, Every day at 07:00, failed 2h ago"));
    expect(onOpen).toHaveBeenCalledWith(MissionId.make("dawn"));
  });

  it("runs the Ritual of its own row, and switches it as the host has it now", async () => {
    // Saved elsewhere since the list was read: the switch must not write the older fields back.
    const latest = { ...wholeRitualOf("dusk"), instruction: "Look again.", title: "Renamed elsewhere" };
    const { host, page } = await ritualsScreen(
      [listedRitualOf("dawn"), listedRitualOf("dusk")],
      [wholeRitualOf("dawn"), wholeRitualOf("dusk")],
      { results: { ReadRitual: latest } },
    );
    press(buttonOf(page, "Run now: Quest dusk"));
    switchTo(page, "Quest dusk is on", false);
    await settle();
    await host.confirmWhere((request) => request._tag === "ReadRitual");
    expect(host.requests()).toMatchObject([
      { _tag: "RunRitual", ritualId: "ritual-dusk" },
      { _tag: "ReadRitual", missionId: "dusk" },
      {
        _tag: "UpdateRitual",
        instruction: "Look again.",
        isOn: false,
        ritualId: "ritual-dusk",
        title: "Renamed elsewhere",
      },
    ]);
  });

  it("names the switch by what it shows when the two reads differ", async () => {
    const { page } = await ritualsScreen([listedRitualOf("dawn")], [{ ...wholeRitualOf("dawn"), isOn: false }]);
    expect(propsOf(switchOf(page, "Quest dawn is off")).checked).toBe(false);
  });

  it("says why under the row when a switch is refused", async () => {
    const { host, page } = await ritualsScreen([listedRitualOf("dawn")], [wholeRitualOf("dawn")]);
    switchTo(page, "Quest dawn is on", false);
    await settle();
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("keeps the run, Run now and the switch on a phone's row", async () => {
    const { page } = await ritualsScreen([listedRitualOf("dawn")], [wholeRitualOf("dawn")], { isTouch: true });
    expect(shows(page, "Every day at 07:00, not run yet")).toBe(true);
    expect(buttonOf(page, "Run now: Quest dawn")).toBeDefined();
    expect(switchOf(page, "Quest dawn is on")).toBeDefined();
  });

  it("neither runs nor switches a Ritual of an archived Outpost, and says why", async () => {
    const { page } = await ritualsScreen([listedRitualOf("dawn")], [wholeRitualOf("dawn", true)]);
    expect(propsOf(buttonOf(page, "Run now: Quest dawn"))["aria-disabled"]).toBe(true);
    expect(propsOf(switchOf(page, "Quest dawn is on")).disabled).toBe(true);
    expect(shows(page, outpostArchivedNotice)).toBe(true);
  });

  it("says why when the Rituals cannot be read, and keeps their switches off", async () => {
    const { page } = await ritualsScreen([listedRitualOf("dawn")], [{}]);
    expect(page.select((element) => element.textContent.startsWith("Missing key")).length).toBeGreaterThan(0);
    expect(propsOf(switchOf(page, "Quest dawn is on")).disabled).toBe(true);
  });

  it("says why under the row when the host refuses", async () => {
    const { host, page } = await ritualsScreen([listedRitualOf("dawn")], [wholeRitualOf("dawn")]);
    press(buttonOf(page, "Run now: Quest dawn"));
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("offers New Ritual on the desktop only, and says when there is none", async () => {
    const { page } = await ritualsScreen([], []);
    expect(shows(page, "No Rituals yet.")).toBe(true);
    expect(buttonOf(page, "New Ritual")).toBeDefined();
    const phone = await ritualsScreen([], [], { isTouch: true });
    expect(() => buttonOf(phone.page, "New Ritual")).toThrow();
  });
});
