import { MissionId, ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { paneTabNames } from "../../src/conversation/questTabMemory";
import { channelTabNames } from "../../src/shell/channelTabs";
import { channelTabOf, questTabOf } from "../../src/shell/columns/columnMemory";
import { initialColumnState } from "../../src/shell/columns/columnState";
import {
  channelAsked,
  errandReopened,
  initialOutpostMemory,
  type OutpostMemory,
  placeArrived,
  questAwaited,
  viewLeftOf,
  type Watched,
  windowOpened,
  windowShown,
} from "../../src/shell/columns/outpostMemory";
import { defaultOutpostView, type Place } from "../../src/shell/outpostViews";

// The per-Outpost memory's steps (realm-workspaces, task 07), each without rendering: what is remembered next, and what
// is to be done about it.

const place: Place = { hostKey: "local", outpostId: "outpost-a", realmId: "iskios" };
const calm = MissionId.make("calm");
const errand = ThreadId.make("errand");
const closed: Watched = {
  errandOpenCount: 0,
  errandsRequest: null,
  missionId: null,
  openCount: 0,
  openThread: null,
};
const onCalm: Watched = { ...closed, missionId: calm, openCount: 1 };
const saved = { ...defaultOutpostView, questId: "calm" };
const press = { isPointingAtChannel: false };
const listed = { areQuestsListed: true, missions: [{ id: calm, workspaceId: "outpost-a" as never }] };
const noTabs = { channelTab: null, questTab: null };

/** The memory of columns that stand on the place, arrived with what the window shows. */
const standingOn = (now: Watched = closed, view = saved): OutpostMemory =>
  placeArrived(initialOutpostMemory(now), { channelRequest: null, isQuestResolved: true, now, place, view }).memory;

describe("arriving on a place", () => {
  it.each([
    { isErrandOpened: false, name: "with nothing open", now: closed, opening: "outpost" },
    { isErrandOpened: false, name: "on a quest just opened", now: onCalm, opening: "quest" },
    {
      isErrandOpened: true,
      name: "on an errand just opened",
      now: { ...onCalm, errandOpenCount: 1, openThread: errand },
      opening: "quest",
    },
  ])("opens $name", ({ now, opening, isErrandOpened }) => {
    const arrival = placeArrived(initialOutpostMemory(now), {
      channelRequest: null,
      isQuestResolved: true,
      now,
      place,
      view: saved,
    });
    expect(arrival).toMatchObject({ isErrandOpened, memory: { place, view: saved }, opening });
  });

  it("opens on the channel when something points at it", () => {
    const channelRequest = { isPointingAtChannel: true };
    const given = { channelRequest, isQuestResolved: true, now: onCalm, place, view: saved };
    expect(placeArrived(initialOutpostMemory(onCalm), given).opening).toBe("channel");
  });

  it("awaits no quest whose Outpost is already known", () => {
    expect(questAwaited(standingOn(), onCalm, true).pendingQuest).toBeNull();
  });

  it("reveals the quest column for a quest whose Outpost was not known when it was opened", () => {
    const waiting = questAwaited(standingOn(), onCalm, false);
    expect(waiting.pendingQuest).toBe(calm);
    const looked = windowOpened(waiting, onCalm).memory;
    const other = { ...place, outpostId: "outpost-b" };
    const given = { channelRequest: null, isQuestResolved: true, now: onCalm, place: other, view: defaultOutpostView };
    expect(placeArrived(looked, given)).toMatchObject({ memory: { pendingQuest: null }, opening: "quest" });
    expect(questAwaited(waiting, closed, false).pendingQuest).toBeNull();
  });
});

describe("taking what the channel was asked", () => {
  it("reopens the saved quest on a press, and takes it once", () => {
    const asked = channelAsked(standingOn(), press, listed, () => saved);
    expect(asked).toMatchObject({ memory: { isOpeningOwned: true }, opening: "outpost", quest: calm });
    expect(channelAsked(asked?.memory as OutpostMemory, press, listed, () => saved)).toBeNull();
  });

  it("waits for the quest listing before taking a press", () => {
    expect(channelAsked(standingOn(), press, { areQuestsListed: false, missions: [] }, () => saved)).toBeNull();
  });

  it("shows the channel and reopens no quest when something points at it", () => {
    const asked = channelAsked(standingOn(), { isPointingAtChannel: true }, listed, () => saved);
    expect(asked).toMatchObject({ opening: "channel", quest: null });
  });

  it("takes a request made before any place without moving the columns", () => {
    const asked = channelAsked(initialOutpostMemory(closed), press, listed, () => saved);
    expect(asked).toMatchObject({ memory: { takenRequest: press }, opening: null, quest: null });
  });
});

describe("looking at what the window opened", () => {
  it("unfolds for the owner's quest and errand", () => {
    const now = { ...onCalm, errandOpenCount: 1, openThread: errand };
    expect(windowOpened(standingOn(), now)).toMatchObject({
      isErrandOpened: true,
      isExplicitQuestOpening: true,
      isQuestOpened: true,
    });
  });

  it("unfolds nothing for the quest and errand the memory reopened", () => {
    const pressed = channelAsked(standingOn(), press, listed, () => saved)?.memory as OutpostMemory;
    const now = { ...onCalm, errandOpenCount: 1, openThread: errand };
    const opened = windowOpened(errandReopened(pressed, errand), now);
    expect(opened).toMatchObject({ isErrandOpened: false, isQuestOpened: false });
    expect(opened.memory).toMatchObject({ restoringErrand: null, restoringQuest: null });
  });

  it("tells a new request for the errand panel from the one it saw", () => {
    const now = { ...closed, errandsRequest: {} };
    const first = windowOpened(standingOn(), now);
    expect(first.isErrandsAsked).toBe(true);
    expect(windowOpened(first.memory, now).isErrandsAsked).toBe(false);
  });
});

describe("saving what a place shows", () => {
  it("saves nothing before a place, nor while a quest restore is on its way", () => {
    expect(windowShown(initialOutpostMemory(closed), onCalm, initialColumnState, noTabs).save).toBeNull();
    const pressed = channelAsked(standingOn(), press, listed, () => saved)?.memory as OutpostMemory;
    expect(windowShown(pressed, closed, initialColumnState, noTabs).save).toBeNull();
  });

  it("keeps the saved quest of a place the owner opened nothing in", () => {
    expect(windowShown(standingOn(), closed, initialColumnState, noTabs).save?.view.questId).toBe("calm");
    expect(viewLeftOf(standingOn(), initialColumnState, noTabs).questId).toBe("calm");
  });

  it("forgets the errand once the owner goes back to the quest", () => {
    const inErrand = { ...onCalm, errandOpenCount: 1, openThread: errand };
    const first = windowShown(standingOn(), inErrand, initialColumnState, noTabs);
    expect(first.save?.view.errandByQuest).toEqual({ calm: "errand" });
    const back = windowShown(first.memory, { ...inErrand, openThread: null }, initialColumnState, noTabs);
    expect(back.save?.view.errandByQuest).toEqual({});
  });
});

describe("the saved tabs", () => {
  it("opens on any tab a pane names, and on none for a name no pane has", () => {
    for (const tab of paneTabNames) expect(questTabOf({ ...defaultOutpostView, questTab: tab })).toBe(tab);
    for (const tab of channelTabNames) expect(channelTabOf({ ...defaultOutpostView, channelTab: tab })).toBe(tab);
    expect(questTabOf({ ...defaultOutpostView, questTab: "Lore" })).toBeNull();
    expect(channelTabOf({ ...defaultOutpostView, channelTab: "Lore" })).toBeNull();
  });
});
