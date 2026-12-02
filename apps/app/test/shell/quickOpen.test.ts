import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  QuickOpenModal,
  type QuickOpenOtherHostRealm,
  type QuickOpenOutpostItem,
  type QuickOpenQuestItem,
} from "../../src/shell/quickOpen";
import { nextQuickOpenIndex } from "../../src/shell/quickOpen/quickOpenKeys";
import { groupQuickOpenEntries, quickOpenActions, rankQuickOpen } from "../../src/shell/quickOpen/quickOpenRules";

const sampleQuests: readonly QuickOpenQuestItem[] = [
  {
    id: "quest-current",
    outpostName: "Atlas API",
    realmId: "realm-personal",
    realmName: "Personal",
    state: "Underway",
    title: "Atlas migration plan",
  },
  {
    id: "quest-other-realm",
    outpostName: "Billing",
    realmId: "realm-work",
    realmName: "Work",
    state: "Attention",
    title: "Atlas invoice audit",
  },
  {
    id: "quest-borderlands",
    outpostName: null,
    realmId: "realm-personal",
    realmName: "Personal",
    state: "Resting",
    title: "Weekend errands",
  },
];

const sampleOutposts: readonly QuickOpenOutpostItem[] = [
  { id: "outpost-atlas", name: "Atlas Core", realmId: "realm-personal" },
  { id: "outpost-work", name: "Atlas Work", realmId: "realm-work" },
];

const sampleOtherHostRealms: readonly QuickOpenOtherHostRealm[] = [
  {
    hostId: "host-studio",
    hostName: "Studio Mac",
    isReachable: true,
    realmId: "realm-studio-atlas",
    realmName: "Atlas Studio",
  },
  {
    hostId: "host-mini",
    hostName: "Atlas Mini",
    isReachable: false,
    realmId: "realm-mini-lab",
    realmName: "Lab",
  },
];

const noop = () => {};

describe("ranking Quick open entries", () => {
  it("lists recent quests first and then all six agreed actions with no duplicated shortcut subtitle when the query is empty", () => {
    const entries = rankQuickOpen({
      currentRealmId: "realm-personal",
      otherHostRealms: sampleOtherHostRealms,
      outposts: sampleOutposts,
      query: "   ",
      quests: sampleQuests,
      recentQuestIds: ["quest-borderlands", "quest-current", "quest-borderlands", "missing-quest"],
    });

    expect(
      entries.slice(0, 2).map((entry) => ({ id: entry.id, section: entry.section, subtitle: entry.subtitle })),
    ).toEqual([
      { id: "quest:quest-borderlands", section: "recent", subtitle: "Borderlands" },
      { id: "quest:quest-current", section: "recent", subtitle: "Atlas API" },
    ]);

    const actionEntries = entries.slice(2);
    expect(actionEntries).toHaveLength(6);
    expect(actionEntries.map((entry) => entry.title)).toEqual([
      "New quest",
      "New quest in an Outpost",
      "Reopen the last closed pane",
      "Open the Chronicle",
      "Open the Archive",
      "Open the Workshop",
    ]);
    expect(actionEntries.every((entry) => entry.section === "actions" && entry.subtitle === null)).toBe(true);
    expect(quickOpenActions).toHaveLength(6);
  });

  it("orders matches by current Realm, host other Realms, other hosts Realms by name only, and actions", () => {
    const entries = rankQuickOpen({
      currentRealmId: "realm-personal",
      otherHostRealms: [
        ...sampleOtherHostRealms,
        {
          hostId: "host-remote",
          hostName: "Remote Box",
          isReachable: false,
          realmId: "realm-remote-new",
          realmName: "New Horizon",
        },
      ],
      outposts: [...sampleOutposts, { id: "outpost-new", name: "New Outpost", realmId: "realm-personal" }],
      query: "new",
      quests: [
        ...sampleQuests,
        {
          id: "quest-cur-new",
          outpostName: "Core",
          realmId: "realm-personal",
          realmName: "Personal",
          state: "Underway",
          title: "New onboarding flow",
        },
        {
          id: "quest-other-new",
          outpostName: "Ops",
          realmId: "realm-work",
          realmName: "Work",
          state: "Resting",
          title: "New deploy script",
        },
      ],
      recentQuestIds: [],
    });

    expect(entries.map((entry) => ({ section: entry.section, tag: entry._tag, title: entry.title }))).toEqual([
      { section: "current", tag: "Quest", title: "New onboarding flow" },
      { section: "current", tag: "Outpost", title: "New Outpost" },
      { section: "otherRealms", tag: "Quest", title: "New deploy script" },
      { section: "otherHosts", tag: "OtherHostRealm", title: "New Horizon" },
      { section: "actions", tag: "Action", title: "New quest" },
      { section: "actions", tag: "Action", title: "New quest in an Outpost" },
    ]);

    const otherRealmQuest = entries.find((entry) => entry.section === "otherRealms");
    expect(otherRealmQuest?.realmName).toBe("Work");
  });

  it("matches other hosts by cached Realm name only and ignores host names", () => {
    const entries = rankQuickOpen({
      currentRealmId: "realm-personal",
      otherHostRealms: sampleOtherHostRealms,
      outposts: sampleOutposts,
      query: "atlas",
      quests: sampleQuests,
      recentQuestIds: [],
    });

    const otherHostMatches = entries.filter((entry) => entry.section === "otherHosts");
    expect(otherHostMatches.map((entry) => entry.title)).toEqual(["Atlas Studio"]);
    expect(otherHostMatches[0]?.subtitle).toBe("Studio Mac");
  });

  it("groups entries into contiguous sections and wraps keyboard index navigation", () => {
    const entries = rankQuickOpen({
      currentRealmId: "realm-personal",
      otherHostRealms: sampleOtherHostRealms,
      outposts: sampleOutposts,
      query: "",
      quests: sampleQuests,
      recentQuestIds: ["quest-current"],
    });
    const groups = groupQuickOpenEntries(entries);
    expect(groups.map((group) => group.section)).toEqual(["recent", "actions"]);
    expect(nextQuickOpenIndex(0, -1, 4)).toBe(3);
    expect(nextQuickOpenIndex(3, 1, 4)).toBe(0);
    expect(nextQuickOpenIndex(0, 1, 0)).toBe(0);
  });
});

describe("rendering QuickOpenModal", () => {
  it("renders nothing while hidden", () => {
    const markup = renderToStaticMarkup(
      createElement(QuickOpenModal, {
        currentRealmId: "realm-personal",
        isVisible: false,
        onClose: noop,
        onSelect: noop,
        otherHostRealms: sampleOtherHostRealms,
        outposts: sampleOutposts,
        quests: sampleQuests,
        recentQuestIds: ["quest-current"],
      }),
    );
    expect(markup).toBe("");
  });

  it("renders recent quests, actions with each shortcut shown once, and desktop keyboard hints when open", () => {
    const markup = renderToStaticMarkup(
      createElement(QuickOpenModal, {
        currentRealmId: "realm-personal",
        isVisible: true,
        onClose: noop,
        onOpenInSplit: noop,
        onSelect: noop,
        otherHostRealms: sampleOtherHostRealms,
        outposts: sampleOutposts,
        quests: sampleQuests,
        recentQuestIds: ["quest-current"],
      }),
    );
    expect(markup).toContain("Recent");
    expect(markup).toContain("Atlas migration plan");
    expect(markup).toContain("Actions");
    expect(markup).toContain("New quest in an Outpost");
    expect(markup).toContain("Open the Workshop");
    expect(markup).toContain("Enter to open");
    for (const action of quickOpenActions) {
      expect(markup.split(`>${action.shortcut}<`).length - 1).toBe(1);
    }
  });

  it("renders a full-screen sheet with a Close button on narrow viewports", () => {
    const markup = renderToStaticMarkup(
      createElement(QuickOpenModal, {
        currentRealmId: "realm-personal",
        isNarrow: true,
        isVisible: true,
        onClose: noop,
        onSelect: noop,
        otherHostRealms: sampleOtherHostRealms,
        outposts: sampleOutposts,
        quests: sampleQuests,
        recentQuestIds: [],
      }),
    );
    expect(markup).toContain("Close");
    expect(markup).not.toContain("Enter to open");
  });
});
