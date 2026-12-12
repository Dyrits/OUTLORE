import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { lastProps, mountLog, probeMode, standingScreens } from "../fixtures/screenProbes";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";
import { quest } from "../fixtures/windowLocations";
import { screenOf } from "./windowScreenHarness";

const roots: StandInRoot[] = [];

afterEach(() => {
  probeMode.isStatic = false;
  for (const root of roots.splice(0)) root.unmount();
});

/** The screens of a location in the order they stand, a parked one in brackets. */
const drawn = (name: string, isWide: boolean) => {
  probeMode.isStatic = true;
  const markup = renderToStaticMarkup(screenOf(name, isWide));
  probeMode.isStatic = false;
  return [...markup.matchAll(/<i>(\w+) ([^<]*)<\/i>/g)].map(([, screen, props]) =>
    props.includes("&quot;isParked&quot;:true") ? `(${screen})` : screen,
  );
};

const mounted = () => {
  const root = createStandInRoot();
  roots.push(root);
  return (name: string, isWide: boolean) => {
    mountLog.length = 0;
    root.render(screenOf(name, isWide));
    return [...mountLog];
  };
};

describe("what a wide window draws", () => {
  it("stands on the columns, and parks them under the Workshop, a place or a form", () => {
    expect(drawn("home", true)).toEqual(["ColumnHost"]);
    expect(drawn("channel", true)).toEqual(["ColumnHost"]);
    expect(drawn("quest", true)).toEqual(["ColumnHost"]);
    expect(drawn("channelWorkshop", true)).toEqual(["(ColumnHost)", "Settings"]);
    expect(drawn("questWorkshop", true)).toEqual(["(ColumnHost)", "Settings"]);
    expect(drawn("channelForm", true)).toEqual(["(ColumnHost)", "RitualForm"]);
    expect(drawn("questWorkshopForm", true)).toEqual(["(ColumnHost)", "RitualForm"]);
    expect(drawn("homeForm", true)).toEqual(["(ColumnHost)", "RitualForm"]);
  });

  it("shows a place alone where nothing stands under it", () => {
    expect(drawn("inbox", true)).toEqual(["Inbox"]);
    expect(drawn("workshopFromHome", true)).toEqual(["Settings"]);
    expect(drawn("permissions", true)).toEqual(["Permissions"]);
    expect(drawn("inboxForm", true)).toEqual(["RitualForm"]);
  });

  it("never remounts the columns while a quest, the Workshop or a form comes and goes", () => {
    const show = mounted();
    expect(show("channel", true)).toEqual(["+ColumnHost"]);
    expect(show("channelQuest", true)).toEqual([]);
    expect(show("channelQuestWorkshop", true)).toEqual(["+Settings"]);
    expect(show("channelQuestForm", true)).toEqual(["-Settings", "+RitualForm"]);
  });
});

describe("what a narrow window draws", () => {
  it("keeps the channel and the quest mounted, parked, beneath what covers them", () => {
    expect(drawn("channel", false)).toEqual(["ChannelPane"]);
    expect(drawn("channelQuest", false)).toEqual(["(ChannelPane)", "Conversation"]);
    expect(drawn("channelWorkshop", false)).toEqual(["(ChannelPane)", "Settings"]);
    expect(drawn("channelForm", false)).toEqual(["(ChannelPane)", "RitualForm"]);
    expect(drawn("questForm", false)).toEqual(["(Conversation)", "RitualForm"]);
    expect(drawn("questStarter", false)).toEqual(["(Conversation)", "ErrandStarter"]);
    expect(drawn("questStarterForm", false)).toEqual(["(Conversation)", "RitualForm"]);
  });

  it("shows one screen where there is no channel or quest", () => {
    expect(drawn("home", false)).toEqual(["Chronicle"]);
    expect(drawn("inbox", false)).toEqual(["Inbox"]);
    expect(drawn("inboxForm", false)).toEqual(["RitualForm"]);
  });

  it("keeps the conversation through a form and the errand starter", () => {
    const show = mounted();
    expect(show("quest", false)).toEqual(["+Conversation"]);
    expect(show("questForm", false)).toEqual(["+RitualForm"]);
    expect(show("quest", false)).toEqual(["-RitualForm"]);
    expect(show("questStarter", false)).toEqual(["+ErrandStarter"]);
  });
});

describe("a jump to an entry", () => {
  const targetsShown = () => standingScreens().map((screen) => screen.includes('"target":"m1"'));
  const target = { messageId: "m1", questionId: null, threadId: null, waitingAt: null };

  it("shows its target once its quest shows, and forgets it once the owner leaves", () => {
    const show = mounted();
    show("inbox", false);
    const open = lastProps.get("Inbox")?.onOpenMission;
    if (typeof open !== "function") throw new Error("Expected the Inbox to open quests");
    act(() => open(quest, target));
    expect(targetsShown()).toEqual([false]);
    show("quest", false);
    expect(targetsShown()).toEqual([true]);
    show("chronicle", false);
    show("quest", false);
    expect(targetsShown()).toEqual([false]);
  });
});
