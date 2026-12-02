import type {
  ErrandMatch,
  MissionId,
  MissionSummary,
  ThreadId,
  WorkspaceChoice,
  WorkspaceId,
} from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import type { RealmCard } from "../../src/realms/realmCards";
import {
  quickOpenErrandItemsOf,
  quickOpenOtherHostRealmItemsOf,
  quickOpenOutpostItemsOf,
  quickOpenQuestItemsOf,
} from "../../src/shell/quickOpen/quickOpenItems";

const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const workspaceId = (value: string) => value as WorkspaceId;

const missionFixture = (id: string, realmId: string | undefined): MissionSummary => ({
  budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
  consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zeroTokens, turns: 1, unpricedTurns: 0 },
  harness: "claude",
  id: id as MissionId,
  isEmpty: false,
  isTitleByUser: true,
  lastActivityAt: 1,
  lastExchange: { owner: null, reply: null },
  model: "default",
  pinnedAt: null,
  prompt: null,
  ...(realmId === undefined ? {} : { realmId: realmId as MissionSummary["realmId"] }),
  ritual: null,
  runningCount: 0,
  state: "Resting",
  threadCount: 1,
  title: `Quest ${id}`,
  topThreadId: `top-${id}` as ThreadId,
  usage: zeroTokens,
  workspaceId: null,
  workspaceName: "Garden",
});

const card = (id: string, hostId: string, name: string): RealmCard => ({
  crest: { emblem: "compass", hue: 38 },
  hostId,
  hostName: `Host of ${name}`,
  id: id as RealmCard["id"],
  isReachable: hostId !== "host-away",
  look: "Light",
  name,
  position: 0,
  theme: { _tag: "Classic", name: "Iskios" },
});

describe("building Quick open items", () => {
  it("gives each quest its Realm's card, its top thread, and the default Realm when it has none", () => {
    const quests = quickOpenQuestItemsOf(
      [missionFixture("m-cur", "realm-personal"), missionFixture("m-loose", undefined)],
      [card("realm-personal", "host-here", "Personal"), card("realm-work", "host-here", "Work")],
      "host-here",
    );
    expect(quests).toEqual([
      {
        crest: { emblem: "compass", hue: 38 },
        id: "m-cur",
        outpostName: "Garden",
        realmId: "realm-personal",
        realmName: "Personal",
        state: "Resting",
        title: "Quest m-cur",
        topThreadId: "top-m-cur",
      },
      {
        id: "m-loose",
        outpostName: "Garden",
        realmId: "iskios",
        realmName: "iskios",
        state: "Resting",
        title: "Quest m-loose",
        topThreadId: "top-m-loose",
      },
    ]);
  });

  it("keeps another host's cards out of the quests' Realm names", () => {
    const quests = quickOpenQuestItemsOf(
      [missionFixture("m-1", "realm-here")],
      [card("realm-here", "host-here", "Here"), card("realm-there", "host-away", "There")],
      "host-here",
    );
    expect(quests[0]?.realmName).toBe("Here");
  });

  it("lists the Outposts with their Realm, defaulting one without", () => {
    const outposts = quickOpenOutpostItemsOf([
      { id: workspaceId("w-1"), name: "Garden", path: "/garden", pinnedAt: null, realmId: "realm-personal" },
      { id: workspaceId("w-2"), name: "Loose", path: "/loose", pinnedAt: null },
    ] as ReadonlyArray<WorkspaceChoice>);
    expect(outposts).toEqual([
      { id: "w-1", name: "Garden", realmId: "realm-personal" },
      { id: "w-2", name: "Loose", realmId: "iskios" },
    ]);
  });

  it("offers the other hosts' Realms by name only, keeping whether each host can be reached", () => {
    const others = quickOpenOtherHostRealmItemsOf(
      [card("realm-here", "host-here", "Here"), card("realm-away", "host-away", "Away")],
      "host-here",
    );
    expect(others).toEqual([
      { hostId: "host-away", hostName: "Host of Away", isReachable: false, realmId: "realm-away", realmName: "Away" },
    ]);
  });

  it("carries each errand match over with its quest and Outpost", () => {
    const errands = quickOpenErrandItemsOf([
      {
        missionId: "m-1" as MissionId,
        outpostId: workspaceId("w-1"),
        outpostName: "Garden",
        questTitle: "Quest m-1",
        state: "Attention",
        threadId: "e-1" as ThreadId,
        title: "Draft the changelog",
      },
    ] as ReadonlyArray<ErrandMatch>);
    expect(errands).toEqual([
      {
        missionId: "m-1",
        outpostName: "Garden",
        questTitle: "Quest m-1",
        state: "Attention",
        threadId: "e-1",
        title: "Draft the changelog",
      },
    ]);
  });
});
