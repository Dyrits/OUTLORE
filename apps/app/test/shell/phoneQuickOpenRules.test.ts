import { MissionSummary, RealmId } from "@outlore/contracts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { defaultRealmCard, type RealmCard } from "../../src/realms/realmCards";
import { phoneQuickOpenRunnersOf, recentQuestIdsOf, reopenableQuestIdOf } from "../../src/shell/phoneQuickOpenRules";
import { quickOpenActions, reopenPaneAction } from "../../src/shell/quickOpen/quickOpenActions";
import { rankQuickOpen } from "../../src/shell/quickOpen/quickOpenRules";
import { commandOfEntry, runQuickOpenCommand } from "../../src/shell/quickOpen/quickOpenSelection";

const emptyUsage = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };

const mission = (id: string, title: string, realmId: string | null, workspaceName: string | null) =>
  Schema.decodeUnknownSync(MissionSummary)({
    budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
    consumption: {
      earlierTurns: 0,
      estimated: 0,
      reported: 0,
      tokens: emptyUsage,
      turns: 0,
      unpricedTurns: 0,
    },
    harness: "claude",
    id,
    isEmpty: false,
    isTitleByUser: false,
    lastActivityAt: 0,
    lastExchange: { owner: null, reply: null },
    model: "default",
    prompt: null,
    ...(realmId === null ? {} : { realmId }),
    ritual: null,
    runningCount: 0,
    state: "Resting",
    threadCount: 1,
    title,
    topThreadId: `${id}-top`,
    usage: emptyUsage,
    workspaceId: workspaceName === null ? null : "one",
    workspaceName,
  });

describe("recalling the quests this device opened", () => {
  const missions = [
    mission("a", "Alpha", null, null),
    mission("b", "Beta", "other", null),
    mission("c", "Gamma", null, null),
  ];

  it("keeps the recent quests the active Realm lists, dropping other Realms' and deleted ones", () => {
    expect(recentQuestIdsOf(["b", "gone", "c", "a"], missions, RealmId.make("iskios"))).toEqual(["c", "a"]);
  });

  it("names the most recent quest other than the open one", () => {
    expect(reopenableQuestIdOf(["c", "a"], "c")).toBe("a");
  });

  it("names no quest when the only recent quest is the open one", () => {
    expect(reopenableQuestIdOf(["c"], "c")).toBeNull();
    expect(reopenableQuestIdOf([], null)).toBeNull();
  });
});

const card = (hostId: string, id: string, name: string): RealmCard => ({
  ...defaultRealmCard,
  hostId,
  id: RealmId.make(id),
  name,
});

/** A stand-in for the app around the phone's sheet, which writes down what it is asked. */
const fakeHost = () => {
  const asked: string[] = [];
  return {
    asked,
    runners: phoneQuickOpenRunnersOf({
      cards: [card("local", "other", "Other"), card("remote", "lab", "Lab")],
      close: () => asked.push("close"),
      hostKey: "local",
      onOpenChannel: (listing) => asked.push(`channel ${listing.id} ${listing.name}`),
      onOpenMission: (missionId) => asked.push(`quest ${missionId}`),
      onOpenOutpostChooser: () => asked.push("outpost chooser"),
      onOpenQuestInRealm: (missionId, realmId) => asked.push(`quest ${missionId} in ${realmId}`),
      onPlace: (place) => asked.push(`place ${place}`),
      onReopenRecent: () => asked.push("reopen"),
      onStartQuest: () => asked.push("new quest"),
      switchRealm: (chosen) => asked.push(`switch ${chosen.hostId} ${chosen.id}`),
    }),
  };
};

describe("choosing a Quick open entry on the phone", () => {
  const quests = [
    { id: "a", outpostName: null, realmId: "iskios", realmName: "Iskios", title: "Alpha" },
    { id: "b", outpostName: null, realmId: "other", realmName: "Other", title: "Beta" },
  ];
  const ranked = (query: string, extra: Partial<Parameters<typeof rankQuickOpen>[0]> = {}) =>
    rankQuickOpen({
      currentRealmId: "iskios",
      otherHostRealms: [],
      outposts: [],
      query,
      quests,
      recentQuestIds: [],
      ...extra,
    });
  const chosen = (entry: ReturnType<typeof ranked>[number] | undefined) => {
    const host = fakeHost();
    if (entry !== undefined) runQuickOpenCommand(commandOfEntry(entry, false), host.runners);
    return host.asked;
  };

  it("closes the sheet and opens the current Realm's quest", () => {
    expect(chosen(ranked("Alpha")[0])).toEqual(["close", "quest a"]);
  });

  it("switches Realm before opening another Realm's quest of the host", () => {
    expect(chosen(ranked("Beta")[0])).toEqual(["close", "switch local other", "quest b in other"]);
  });

  it("opens an Outpost's channel", () => {
    expect(chosen(ranked("one", { outposts: [{ id: "one", name: "One", realmId: "iskios" }] })[0])).toEqual([
      "close",
      "channel one One",
    ]);
  });

  it("switches host for another host's Realm", () => {
    const otherHostRealms = [
      { hostId: "remote", hostName: "Remote", isReachable: true, realmId: "lab", realmName: "Lab" },
    ];
    expect(chosen(ranked("lab", { otherHostRealms })[0])).toEqual(["close", "switch remote lab"]);
  });

  it("answers every built-in action", () => {
    const actions = ranked("", { canReopenPane: true });
    expect(actions.map((entry) => chosen(entry))).toHaveLength(quickOpenActions.length + 1);
    expect(Object.fromEntries(actions.map((entry) => [entry.id, chosen(entry)[1]]))).toEqual({
      "new-outpost-quest": "outpost chooser",
      "new-quest": "new quest",
      "open-archive": "place Archived",
      "open-chronicle": "place Chronicle",
      "open-lore": "place Lore",
      "open-workshop": "place Settings",
      [reopenPaneAction.id]: "reopen",
    });
  });

  it("leaves an errand row to nothing, the sheet staying open", () => {
    const host = fakeHost();
    runQuickOpenCommand({ kind: "openErrand", missionId: "a", threadId: "e-1" }, host.runners);
    expect(host.asked).toEqual([]);
  });
});
