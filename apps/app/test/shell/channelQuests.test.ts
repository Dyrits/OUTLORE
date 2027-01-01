import { MissionId, type MissionSummary } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { PaneTabs } from "../../src/conversation/paneTabs";
import { ArchiveNavigation } from "../../src/foundation/archiveNavigation";
import { ChannelQuests } from "../../src/shell/channelQuests";
import {
  choose,
  connectListHost,
  listedOutpostId,
  listedQuestOf,
  listedRitualOf,
  rowsOf,
  settle,
} from "../fixtures/channelListHost";
import { missionSummaryOf } from "../fixtures/missionSummary";
import { buttonOf, fieldOf, mount, shows } from "../fixtures/mountedScreen";
import { press, type StandInPage, typeInto } from "../fixtures/standInPage";

const headingsOf = (page: StandInPage) =>
  page.select((element) => element.getAttribute("role") === "heading").map((element) => element.textContent);

const questsScreen = async (
  missions: ReadonlyArray<MissionSummary>,
  {
    isTouch = false,
    onOpen = () => {},
    openMission,
    results,
  }: {
    isTouch?: boolean;
    onOpen?: (id: MissionId) => void;
    openMission?: MissionId;
    results?: Parameters<typeof connectListHost>[2];
  } = {},
) => {
  const host = await connectListHost(missions, [], results);
  const page = await mount(
    createElement(ChannelQuests, { client: host.client, isTouch, onOpen, openMission, outpostId: listedOutpostId }),
  );
  await settle();
  return { host, page };
};

describe("the channel's Quests list", () => {
  it("groups the Outpost's quests by how they stand, leaving Rituals and other Outposts out", async () => {
    const { page } = await questsScreen([
      listedQuestOf("done", { state: "Fulfilled" }),
      listedQuestOf("calm"),
      listedQuestOf("busy", { state: "Underway" }),
      listedQuestOf("asks", { state: "Attention" }),
      listedRitualOf("dawn"),
      missionSummaryOf("far", "outpost-b"),
    ]);
    expect(rowsOf(page, "Open quest: ")).toEqual([
      "Open quest: Quest asks, Attention",
      "Open quest: Quest busy, Underway",
      "Open quest: Quest calm, Resting",
      "Open quest: Quest done, Fulfilled",
    ]);
    expect(headingsOf(page)).toEqual(["Needs you", "Underway", "Resting", "Fulfilled"]);
    expect(shows(page, "No quests yet.")).toBe(false);
  });

  it("leaves the row's own menu button off non-touch screens", async () => {
    const { page } = await questsScreen([listedQuestOf("apple"), listedQuestOf("pear")]);
    expect(rowsOf(page, "Actions for ")).toEqual([]);
  });

  it("reads a row's latest words and age, and tints the quest open beside the list", async () => {
    const quest = listedQuestOf("apple", {
      lastActivityAt: Date.now() - 2 * 3_600_000,
      lastExchange: { owner: "Go", reply: "All done." },
    });
    const { page } = await questsScreen([quest, listedQuestOf("pear")], { openMission: quest.id });
    expect(shows(page, "All done.")).toBe(true);
    expect(shows(page, "2h")).toBe(true);
    expect(buttonOf(page, "Open quest: Quest apple, Resting").getAttribute("aria-current")).toBe("true");
    expect(buttonOf(page, "Open quest: Quest pear, Resting").getAttribute("aria-current")).toBe(null);
  });

  it("asks before ending a quest at work, and keeps asking when the quest moves to another group", async () => {
    const question = "1 thread is still running. Stop it and mark as done?";
    const other = listedQuestOf("pear", { state: "Attention" });
    const { host, page } = await questsScreen([listedQuestOf("apple", { state: "Underway" }), other], {
      results: { PreviewEnding: { question, snapshot: "at-work", workingCount: 1 } },
    });
    choose(buttonOf(page, "Open quest: Quest apple, Underway"), "Mark as done");
    await settle();
    await host.confirmAll();
    expect(shows(page, question)).toBe(true);
    const moved = [listedQuestOf("apple", { state: "Attention" }), other];
    await host.answerReads({ ListMissions: { missions: moved, workspaces: [] } });
    expect(headingsOf(page)).toEqual(["Needs you"]);
    expect(shows(page, question)).toBe(true);
  });

  it("keeps the row's own menu button on touch screens and hides it while its quest is ending", async () => {
    const { host, page } = await questsScreen([listedQuestOf("apple")], { isTouch: true });
    expect(rowsOf(page, "Actions for ")).toEqual(["Actions for Quest apple"]);
    choose(buttonOf(page, "Open quest: Quest apple, Resting"), "Mark as done");
    await settle();
    expect(rowsOf(page, "Actions for ")).toEqual([]);
    expect(host.sent()).toEqual(["PreviewEnding"]);
  });

  it("leaves an archived quest, though its row is gone before the host has answered", async () => {
    const host = await connectListHost([listedQuestOf("apple")], [], {
      EndMission: { workspaceId: listedOutpostId, workspaceName: "Outpost A" },
      PreviewEnding: { question: null, snapshot: "idle", workingCount: 0 },
    });
    const left: unknown[] = [];
    const page = await mount(
      createElement(
        ArchiveNavigation.Provider,
        { value: { outpost: () => {}, quest: (_, quest) => left.push(quest) } },
        createElement(ChannelQuests, {
          client: host.client,
          onOpen: () => {},
          openMission: MissionId.make("apple"),
          outpostId: listedOutpostId,
        }),
      ),
    );
    await settle();
    choose(buttonOf(page, "Open quest: Quest apple, Resting"), "Archive quest");
    await settle();
    await host.confirmWhere((request) => request._tag === "PreviewEnding");
    await host.answerReads({ ListMissions: { missions: [], workspaces: [] } });
    expect(rowsOf(page, "Open quest: ")).toEqual([]);
    await host.confirmWhere((request) => request._tag === "EndMission");
    expect(left).toEqual(["apple"]);
  });

  it("sends each menu action for its own quest", async () => {
    const { host, page } = await questsScreen([
      listedQuestOf("open"),
      listedQuestOf("done", { state: "Fulfilled" }),
      listedQuestOf("blank", { isEmpty: true }),
    ]);
    choose(buttonOf(page, "Open quest: Quest open, Resting"), "Mark as done");
    choose(buttonOf(page, "Open quest: Quest done, Fulfilled"), "Mark as not done");
    choose(buttonOf(page, "Open quest: Quest blank, Resting"), "Delete quest");
    await settle();
    expect(host.requests()).toMatchObject([
      { _tag: "PreviewEnding", ending: "Fulfilled", missionId: "open" },
      { _tag: "ReopenMission", missionId: "done" },
      { _tag: "PreviewEnding", ending: "Archived", missionId: "blank" },
    ]);
  });

  it("narrows to the titles that hold what is typed, and says when none does", async () => {
    const { page } = await questsScreen([listedQuestOf("apple"), listedQuestOf("pear")]);
    typeInto(fieldOf(page, "Search quests"), "pea");
    expect(rowsOf(page, "Open quest: ")).toEqual(["Open quest: Quest pear, Resting"]);
    typeInto(fieldOf(page, "Search quests"), "kiwi");
    expect(rowsOf(page, "Open quest: ")).toEqual([]);
    expect(shows(page, "No quest has that title.")).toBe(true);
  });

  it("says when the Outpost has no quest", async () => {
    const { page } = await questsScreen([]);
    expect(shows(page, "No quests yet.")).toBe(true);
  });

  it("opens the quest of the pressed row, and the one New quest starts in the Outpost", async () => {
    const onOpen = vi.fn();
    const { host, page } = await questsScreen([listedQuestOf("apple")], {
      onOpen,
      results: { StartEmptyQuest: { missionId: "started", threadId: "top-started" } },
    });
    press(buttonOf(page, "Open quest: Quest apple, Resting"));
    expect(onOpen).toHaveBeenLastCalledWith(MissionId.make("apple"));
    press(buttonOf(page, "New quest"));
    await settle();
    expect(host.requests()).toMatchObject([{ _tag: "StartEmptyQuest", outpostId: "outpost-a" }]);
    await host.confirmAll();
    expect(onOpen).toHaveBeenLastCalledWith(MissionId.make("started"));
  });
});

describe("how many quests a tab holds", () => {
  const tabsOf = (quests: number) =>
    mount(
      createElement(PaneTabs<"Missives" | "Quests">, {
        counts: { Quests: quests },
        names: ["Missives", "Quests"],
        onSelect: () => {},
        selected: "Missives",
      }),
    );

  it("follows the tab's name, and is left out where there is none", async () => {
    const page = await tabsOf(3);
    expect(buttonOf(page, "Quests, 3").textContent).toBe("Quests3");
    const empty = await tabsOf(0);
    expect(buttonOf(empty, "Quests").textContent).toBe("Quests");
    expect(buttonOf(empty, "Missives").textContent).toBe("Missives");
  });
});
