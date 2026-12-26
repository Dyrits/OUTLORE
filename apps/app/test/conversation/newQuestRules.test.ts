import { MissionId, type MissionSummary, RitualId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { currentStackOf, isUnstartedQuestOf, recentQuestsOf, tierCardsOf } from "../../src/conversation/newQuestRules";
import { missionSummaryOf } from "../fixtures/missionSummary";

const fresh = {
  canTakeTurns: true,
  entries: [],
  isRitual: false,
  isTerminalOpen: false,
  messageCount: 0,
  parentId: null,
};

describe("isUnstartedQuestOf", () => {
  it("opens the screen for a quest's own thread with nothing in it", () => {
    expect(isUnstartedQuestOf(fresh)).toBe(true);
  });

  it("keeps the screen over the budget's line a host with a default budget writes", () => {
    expect(isUnstartedQuestOf({ ...fresh, entries: [{ _tag: "BudgetEvent" }] })).toBe(true);
  });

  it.each([
    ["an errand", { parentId: ThreadId.make("parent") }],
    ["a thread that takes no turns", { canTakeTurns: false }],
    ["a Ritual", { isRitual: true }],
    ["a quest with a message", { messageCount: 1 }],
    ["a feed that already draws a first message", { entries: [{ _tag: "LiveFooter" }] }],
    ["an errand opened beneath", { entries: [{ _tag: "BudgetEvent" }, { _tag: "ThreadOpened" }] }],
    ["an open terminal", { isTerminalOpen: true }],
  ])("keeps the conversation for %s", (_case, change) => {
    expect(isUnstartedQuestOf({ ...fresh, ...change })).toBe(false);
  });
});

const tier = (model: string) => ({
  accountId: null,
  backups: [],
  effort: "default" as const,
  harness: "claude" as const,
  model,
});
const settings = {
  companionPresets: { custom: [], tierNames: { Balanced: "Everyday" } },
  tiers: { Balanced: tier("claude-sonnet-5-5"), Heavy: null, Light: tier("claude-haiku-5-5") },
};

describe("tierCardsOf", () => {
  it("offers only the tiers the owner set, lightest first, under the owner's names", () => {
    expect(tierCardsOf(settings, null).map((card) => card.name)).toEqual(["Light", "Everyday"]);
  });

  it("marks the tier the quest runs on, and none while its backups are unread", () => {
    expect(tierCardsOf(settings, tier("claude-sonnet-5-5")).map((card) => card.isChosen)).toEqual([false, true]);
    expect(tierCardsOf(settings, null).some((card) => card.isChosen)).toBe(false);
  });

  it("marks only the first of two tiers that hold the same stack, and keys each by its tier", () => {
    const stack = tier("claude-sonnet-5-5");
    const twins = tierCardsOf({ ...settings, tiers: { Balanced: stack, Heavy: null, Light: stack } }, stack);
    expect(twins.map((card) => [card.key, card.isChosen])).toEqual([
      ["Light", true],
      ["Balanced", false],
    ]);
  });

  it("does not mark a tier when the quest's effort differs from it", () => {
    const current = { ...tier("claude-sonnet-5-5"), effort: "high" as const };
    expect(tierCardsOf(settings, current).some((card) => card.isChosen)).toBe(false);
  });
});

const listed = (id: string, lastActivityAt: number, change: Partial<MissionSummary> = {}) =>
  missionSummaryOf(id, "here", { lastActivityAt, ...change });

const ritual = {
  id: RitualId.make("ritual-dawn"),
  isOn: true,
  lastRunAt: null,
  lastRunState: null,
  nextRunAt: null,
  originMissionId: null,
  schedule: { _tag: "Daily" as const, time: "07:00" },
};

describe("currentStackOf", () => {
  it("is the thread's own choice with its backups, and nothing while those are unread", () => {
    const thread = tier("claude-sonnet-5-5");
    expect(currentStackOf(thread, [])).toEqual(thread);
    expect(currentStackOf(thread, null)).toBeNull();
  });
});

describe("recentQuestsOf", () => {
  const ids = (missions: ReadonlyArray<MissionSummary>) =>
    recentQuestsOf(missions, MissionId.make("new"), WorkspaceId.make("here")).map((mission) => mission.id);

  it("lists the Outpost's other quests, latest first, four at most", () => {
    const missions = [1, 5, 3, 2, 4].map((at) => listed(`q${at}`, at));
    expect(ids(missions)).toEqual(["q5", "q4", "q3", "q2"]);
  });

  it("leaves out the new quest, empty quests, Rituals and other Outposts", () => {
    const missions = [
      listed("new", 9),
      listed("empty", 8, { isEmpty: true }),
      listed("ritual", 7, { ritual }),
      listed("elsewhere", 6, { workspaceId: null }),
      listed("kept", 1),
    ];
    expect(ids(missions)).toEqual(["kept"]);
  });
});
