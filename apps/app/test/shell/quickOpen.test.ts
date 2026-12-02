import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  QuickOpenModal,
  type QuickOpenOtherHostRealm,
  type QuickOpenOutpostItem,
  type QuickOpenQuestItem,
} from "../../src/shell/quickOpen";
import {
  captureQuickOpenFocus,
  clampQuickOpenIndex,
  isQuickOpenSearchTarget,
  nextQuickOpenIndex,
  quickOpenKeyActionOf,
} from "../../src/shell/quickOpen/quickOpenKeys";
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

  it("clamps a stored active index before stepping with Arrow keys after results shrink", () => {
    expect(clampQuickOpenIndex(4, 2)).toBe(1);
    expect(clampQuickOpenIndex(4, 0)).toBe(0);
    // Stored index 4 in a 2-row list highlights row 1, so ArrowDown wraps to 0 and ArrowUp moves to 0.
    expect(nextQuickOpenIndex(4, 1, 2)).toBe(0);
    expect(nextQuickOpenIndex(4, -1, 2)).toBe(0);
    // Stored index 4 in a 3-row list highlights row 2, so ArrowDown wraps to 0 and ArrowUp moves to 1.
    expect(nextQuickOpenIndex(4, 1, 3)).toBe(0);
    expect(nextQuickOpenIndex(4, -1, 3)).toBe(1);
  });

  it("scopes Enter and Mod+Enter to the search input while keeping Escape and arrows active on dialog buttons", () => {
    const searchInput = { tag: "input" };
    const closeButton = { tag: "button" };
    expect(isQuickOpenSearchTarget(searchInput, searchInput)).toBe(true);
    expect(isQuickOpenSearchTarget(closeButton, searchInput)).toBe(false);
    expect(isQuickOpenSearchTarget(closeButton, null)).toBe(false);

    const enterKey = { ctrlKey: false, isComposing: false, key: "Enter", metaKey: false };
    const modEnterKey = { ctrlKey: false, isComposing: false, key: "Enter", metaKey: true };
    const escapeKey = { ctrlKey: false, isComposing: false, key: "Escape", metaKey: false };
    const downKey = { ctrlKey: false, isComposing: false, key: "ArrowDown", metaKey: false };
    const upKey = { ctrlKey: false, isComposing: false, key: "ArrowUp", metaKey: false };

    expect(quickOpenKeyActionOf(enterKey, true, true)).toBe("open");
    expect(quickOpenKeyActionOf(modEnterKey, true, true)).toBe("openInSplit");
    expect(quickOpenKeyActionOf(enterKey, true, false)).toBeNull();
    expect(quickOpenKeyActionOf(modEnterKey, true, false)).toBeNull();
    expect(quickOpenKeyActionOf(escapeKey, true, false)).toBe("close");
    expect(quickOpenKeyActionOf(downKey, true, false)).toBe("next");
    expect(quickOpenKeyActionOf(upKey, true, false)).toBe("previous");
  });

  it("captures the previously focused control before focusing the search input and restores it on close", () => {
    const events: string[] = [];
    let focused: { readonly focus: () => void } | null = null;
    const trigger = {
      focus: () => {
        focused = trigger;
        events.push("focus:trigger");
      },
    };
    const searchInput = {
      focus: () => {
        focused = searchInput;
        events.push("focus:input");
      },
    };
    trigger.focus();
    const restore = captureQuickOpenFocus(focused, searchInput);
    expect(focused).toBe(searchInput);
    restore();
    expect(focused).toBe(trigger);
    expect(events).toEqual(["focus:trigger", "focus:input", "focus:trigger"]);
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
    expect(markup.toLowerCase()).not.toContain("autofocus");
  });
});
