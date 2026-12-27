import { type MissionDetail, type MissionSummary, ThreadId } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { ThreadPanel } from "../../src/conversation/threadPanel";
import { RitualFormNavigation } from "../../src/rituals/ritualFormNavigation";
import { connectHeldHost } from "../fixtures/heldHost";
import { missionSummaryOf } from "../fixtures/missionSummary";
import { buttonOf, mount, shows } from "../fixtures/mountedScreen";
import { press } from "../fixtures/standInPage";

// The quest's panel as its thread fills it (thread-panel; CHG-1075).

const quest = missionSummaryOf("quest", "storefront", { title: "Fix rounding" });

const panelOf = async ({
  mission = quest,
  reads = {},
  thread = {},
}: {
  mission?: MissionSummary;
  reads?: Parameters<typeof connectHeldHost>[0] extends infer Held ? Held : never;
  thread?: object;
} = {}) => {
  const host = await connectHeldHost(reads);
  const opened: string[] = [];
  const rituals: unknown[] = [];
  // The panel reads only these of a quest's detail.
  const detail = {
    loreGauge: { count: 0, tokens: 0, windowTokens: 200_000 },
    mission,
    thread: {
      accountId: null,
      depth: 0,
      effort: "default",
      harness: "claude",
      id: ThreadId.make("top-quest"),
      model: "default",
      title: mission.title,
      workspace: null,
      ...thread,
    },
    threads: [],
  } as unknown as MissionDetail;
  const page = await mount(
    createElement(
      RitualFormNavigation.Provider,
      { value: { open: (target) => rituals.push(target) } },
      createElement(ThreadPanel, {
        client: host.client,
        detail,
        onOpenBudget: () => opened.push("budget"),
        onOpenJournal: () => opened.push("journal"),
        onOpenLore: () => opened.push("lore"),
        onOpenMission: () => {},
        onOpenQuest: () => opened.push("quest"),
      }),
    ),
  );
  return { host, opened, page, rituals };
};

describe("the quest's panel", () => {
  it("says why the journal cannot be read, and opens it from the briefing", async () => {
    const { host, opened, page } = await panelOf();
    await host.refuseAll();
    press(buttonOf(page, "Open the journal. Briefing: Not now."));
    expect(opened).toEqual(["journal"]);
  });

  it("names a folder that is gone and a connector still to connect", async () => {
    const connector = {
      choice: "On",
      connectorId: "github",
      inherited: "Off",
      inheritedFrom: null,
      isEnabled: true,
      name: "GitHub",
      state: "NeedsConnecting",
    };
    const { page } = await panelOf({
      reads: { reads: { ReadConnectorChoices: [connector] } },
      thread: { workspace: { isMissing: true, name: "storefront", path: "/tmp/storefront" } },
    });
    expect(shows(page, "Missing: /tmp/storefront")).toBe(true);
    expect(shows(page, "GitHub (needs connecting)")).toBe(true);
  });

  it("leaves a plain quest to the header's name, and schedules it as a Ritual", async () => {
    const { page, rituals } = await panelOf();
    expect(shows(page, "Fix rounding")).toBe(false);
    press(buttonOf(page, "Schedule as a Ritual"));
    expect(rituals).toEqual([{ kind: "create", originMissionId: quest.id, outpostId: null, outpostPath: null }]);
  });

  it("names a Ritual, where it is renamed", async () => {
    const ritual = missionSummaryOf("dawn", "storefront", {
      ritual: {} as MissionSummary["ritual"],
      title: "Dawn check",
    });
    const { page } = await panelOf({ mission: ritual });
    expect(buttonOf(page, "Rename the quest").textContent).toBe("Dawn check");
  });

  it("names an errand and leads back to its quest", async () => {
    const { opened, page } = await panelOf({ thread: { depth: 1, title: "Check refunds" } });
    expect(shows(page, "Check refunds")).toBe(true);
    press(buttonOf(page, "QuestFix rounding"));
    expect(opened).toEqual(["quest"]);
  });
});
