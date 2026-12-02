import { MissionSummary, RealmId, WorkspaceChoice } from "@outlore/contracts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { defaultRealmCard, type RealmCard } from "../../src/realms/realmCards";
import {
  phoneQuickOpenChoiceOf,
  quickOpenOtherHostRealmsOf,
  quickOpenOutpostsOf,
  quickOpenQuestsOf,
  realmCardOf,
  recentQuestIdsOf,
  reopenableQuestIdOf,
} from "../../src/shell/phoneQuickOpenRules";
import { rankQuickOpen } from "../../src/shell/quickOpen/quickOpenRules";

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

const outpost = (id: string, name: string, realmId: string | null) =>
  Schema.decodeUnknownSync(WorkspaceChoice)({ id, name, path: null, ...(realmId === null ? {} : { realmId }) });

const card = (hostId: string, id: string, name: string, isReachable: boolean): RealmCard => ({
  ...defaultRealmCard,
  hostId,
  hostName: `Host of ${name}`,
  id: RealmId.make(id),
  isReachable,
  name,
});

describe("mapping the host's listing to Quick open's quests and Outposts", () => {
  it("names each quest's Outpost and Realm, defaulting the Realm of a record from before Realms", () => {
    const quests = quickOpenQuestsOf(
      [mission("a", "Alpha", null, "One"), mission("b", "Beta", "other", null)],
      new Map([
        ["iskios", "Iskios"],
        ["other", "Other"],
      ]),
    );
    expect(quests).toEqual([
      { id: "a", outpostName: "One", realmId: "iskios", realmName: "Iskios", state: "Resting", title: "Alpha" },
      { id: "b", outpostName: null, realmId: "other", realmName: "Other", state: "Resting", title: "Beta" },
    ]);
  });

  it("carries each Outpost's Realm the same way", () => {
    expect(quickOpenOutpostsOf([outpost("one", "One", null), outpost("two", "Two", "other")])).toEqual([
      { id: "one", name: "One", realmId: "iskios" },
      { id: "two", name: "Two", realmId: "other" },
    ]);
  });
});

describe("listing the Realms of other hosts from their cards", () => {
  it("leaves the active host's Realms to the quest lists and keeps the others' reachability", () => {
    const realms = quickOpenOtherHostRealmsOf(
      [card("local", "iskios", "Iskios", true), card("remote", "lab", "Lab", false)],
      "local",
    );
    expect(realms).toEqual([
      { hostId: "remote", hostName: "Host of Lab", isReachable: false, realmId: "lab", realmName: "Lab" },
    ]);
  });
});

describe("finding the card a Quick open choice switches to", () => {
  const cards = [card("local", "iskios", "Local Iskios", true), card("remote", "iskios", "Remote Iskios", true)];

  it("matches the host as well as the Realm, since every host has its own default Realm", () => {
    expect(realmCardOf(cards, "remote", "iskios")?.name).toBe("Remote Iskios");
    expect(realmCardOf(cards, "local", "iskios")?.name).toBe("Local Iskios");
  });

  it("finds no card for a Realm the host does not hold", () => {
    expect(realmCardOf(cards, "remote", "lab")).toBeNull();
  });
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

describe("choosing a Quick open entry on the phone", () => {
  const quests = [
    { id: "a", outpostName: null, realmId: "iskios", realmName: "Iskios", title: "Alpha" },
    { id: "b", outpostName: null, realmId: "other", realmName: "Other", title: "Beta" },
  ];

  it("opens the current Realm's quest, and switches Realm for another Realm's quest of the host", () => {
    const entries = rankQuickOpen({
      currentRealmId: "iskios",
      otherHostRealms: [],
      outposts: [],
      query: "a",
      quests,
      recentQuestIds: [],
    });
    expect(phoneQuickOpenChoiceOf(entries[0] ?? null, "iskios")).toEqual({
      kind: "quest",
      questId: "a",
      realmId: "iskios",
      shouldSwitchRealm: false,
    });
    const otherEntries = rankQuickOpen({
      currentRealmId: "iskios",
      otherHostRealms: [],
      outposts: [],
      query: "Beta",
      quests,
      recentQuestIds: [],
    });
    expect(phoneQuickOpenChoiceOf(otherEntries[0] ?? null, "iskios")).toEqual({
      kind: "quest",
      questId: "b",
      realmId: "other",
      shouldSwitchRealm: true,
    });
  });

  it("opens an Outpost, switches host for another host's Realm, and runs an action", () => {
    const outpostEntries = rankQuickOpen({
      currentRealmId: "iskios",
      otherHostRealms: [{ hostId: "remote", hostName: "Remote", isReachable: true, realmId: "lab", realmName: "Lab" }],
      outposts: [{ id: "one", name: "One", realmId: "iskios" }],
      query: "one",
      quests,
      recentQuestIds: [],
    });
    expect(phoneQuickOpenChoiceOf(outpostEntries[0] ?? null, "iskios")).toEqual({
      kind: "outpost",
      outpostId: "one",
      title: "One",
    });
    const realmEntries = rankQuickOpen({
      currentRealmId: "iskios",
      otherHostRealms: [{ hostId: "remote", hostName: "Remote", isReachable: true, realmId: "lab", realmName: "Lab" }],
      outposts: [],
      query: "lab",
      quests,
      recentQuestIds: [],
    });
    expect(phoneQuickOpenChoiceOf(realmEntries[0] ?? null, "iskios")).toEqual({
      hostId: "remote",
      kind: "otherHostRealm",
      realmId: "lab",
    });
    const actionEntries = rankQuickOpen({
      currentRealmId: "iskios",
      otherHostRealms: [],
      outposts: [],
      query: "chronicle",
      quests,
      recentQuestIds: [],
    });
    expect(phoneQuickOpenChoiceOf(actionEntries[0] ?? null, "iskios")).toEqual({
      actionId: "open-chronicle",
      kind: "action",
    });
  });

  it("maps the Lore and the reopen actions, and leaves an errand row to nothing", () => {
    const actions = rankQuickOpen({
      canReopenPane: true,
      currentRealmId: "iskios",
      otherHostRealms: [],
      outposts: [],
      query: "",
      quests: [],
      recentQuestIds: [],
    });
    const chosen = (actionId: string) =>
      actions.find((entry) => entry._tag === "Action" && entry.actionId === actionId);
    expect(phoneQuickOpenChoiceOf(chosen("open-lore") ?? null, "iskios")).toEqual({
      actionId: "open-lore",
      kind: "action",
    });
    expect(phoneQuickOpenChoiceOf(chosen("reopen-pane") ?? null, "iskios")).toEqual({
      actionId: "reopen-pane",
      kind: "action",
    });
    const errand = {
      _tag: "Errand" as const,
      id: "errand:e-1",
      missionId: "a",
      section: "current" as const,
      state: "Underway" as const,
      subtitle: "Quest",
      threadId: "e-1",
      title: "Errand",
    };
    expect(phoneQuickOpenChoiceOf(errand, "iskios")).toBeNull();
  });
});
