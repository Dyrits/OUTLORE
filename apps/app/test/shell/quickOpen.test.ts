import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { type QuickOpenErrandItem, QuickOpenModal } from "../../src/shell/quickOpen";
import { quickOpenActions } from "../../src/shell/quickOpen/quickOpenActions";
import type {
  QuickOpenOtherHostRealm,
  QuickOpenOutpostItem,
  QuickOpenQuestItem,
} from "../../src/shell/quickOpen/quickOpenEntries";
import {
  captureQuickOpenFocus,
  clampQuickOpenIndex,
  isQuickOpenSearchTarget,
  nextQuickOpenIndex,
  quickOpenKeyActionOf,
} from "../../src/shell/quickOpen/quickOpenKeys";
import {
  emptyResultsTextOf,
  groupQuickOpenEntries,
  offeredActionOf,
  rankQuickOpen,
} from "../../src/shell/quickOpen/quickOpenRules";

import { buttonOf, mount } from "../fixtures/mountedScreen";
import { press } from "../fixtures/standInPage";

const sampleQuests: readonly QuickOpenQuestItem[] = [
  {
    id: "quest-current",
    outpostName: "Atlas API",
    realmId: "realm-personal",
    realmName: "Personal",
    state: "Underway",
    title: "Atlas migration plan",
    topThreadId: "top-current",
  },
  {
    id: "quest-other-realm",
    outpostName: "Billing",
    realmId: "realm-work",
    realmName: "Work",
    state: "Attention",
    title: "Atlas invoice audit",
    topThreadId: "top-other",
  },
  {
    id: "quest-borderlands",
    outpostName: null,
    realmId: "realm-personal",
    realmName: "Personal",
    state: "Resting",
    title: "Weekend errands",
    topThreadId: null,
  },
];

const sampleErrands: readonly QuickOpenErrandItem[] = [
  {
    missionId: "quest-current",
    outpostName: "Atlas API",
    questTitle: "Atlas migration plan",
    state: "Attention",
    threadId: "errand-1",
    title: "Draft the changelog",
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

describe("finding the action of a chord", () => {
  const input = {
    currentRealmId: "realm-personal",
    otherHostRealms: sampleOtherHostRealms,
    outposts: sampleOutposts,
    quests: sampleQuests,
    recentQuestIds: [],
  };

  it("finds the action while the query hides its row", () => {
    const query = "atlas";
    expect(rankQuickOpen({ ...input, query }).some((entry) => entry.id === "new-quest")).toBe(false);
    expect(offeredActionOf({ ...input, query }, "new-quest")).toMatchObject({ _tag: "Action", actionId: "new-quest" });
  });

  it("finds nothing for a shortcut that runs no offered action", () => {
    expect(offeredActionOf({ ...input, query: "" }, "quick-open")).toBeNull();
  });
});

describe("ranking Quick open entries", () => {
  it("lists recent quests first and then the agreed actions when the query is empty", () => {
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
    expect(actionEntries.map((entry) => entry.title)).toEqual([
      "New quest",
      "New quest in an Outpost",
      "Open the Inbox",
      "Open the Archive",
      "Open Lore",
      "Open the Workshop",
    ]);
    expect(actionEntries.every((entry) => entry.section === "actions" && entry.subtitle === null)).toBe(true);
    expect(quickOpenActions).toHaveLength(6);
  });

  it("keeps a quest's top thread with its recent entry", () => {
    const entries = rankQuickOpen({
      currentRealmId: "realm-personal",
      otherHostRealms: [],
      outposts: [],
      query: "",
      quests: sampleQuests,
      recentQuestIds: ["quest-current"],
    });
    const recent = entries[0];
    expect(recent && recent._tag === "Quest" ? recent.topThreadId : undefined).toBe("top-current");
  });

  it("orders matches by the current Realm's quests, errands and Outposts, then other Realms, other hosts, and actions", () => {
    const entries = rankQuickOpen({
      currentRealmId: "realm-personal",
      errands: sampleErrands,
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
      query: "atlas",
      quests: sampleQuests,
      recentQuestIds: [],
    });

    expect(entries.map((entry) => ({ section: entry.section, tag: entry._tag, title: entry.title }))).toEqual([
      { section: "current", tag: "Quest", title: "Atlas migration plan" },
      { section: "current", tag: "Outpost", title: "Atlas Core" },
      { section: "otherRealms", tag: "Quest", title: "Atlas invoice audit" },
      { section: "otherHosts", tag: "OtherHostRealm", title: "Atlas Studio" },
    ]);

    const otherRealmQuest = entries.find((entry) => entry.section === "otherRealms");
    expect(otherRealmQuest?.realmName).toBe("Work");
  });

  it("matches the current Realm's errands by title and keeps them in the current Realm's own group", () => {
    const entries = rankQuickOpen({
      currentRealmId: "realm-personal",
      errands: sampleErrands,
      otherHostRealms: [],
      outposts: [],
      query: "changelog",
      quests: sampleQuests,
      recentQuestIds: [],
    });
    const errand = entries[0];
    expect(
      errand && errand._tag === "Errand"
        ? { missionId: errand.missionId, section: errand.section, subtitle: errand.subtitle, threadId: errand.threadId }
        : null,
    ).toEqual({
      missionId: "quest-current",
      section: "current",
      subtitle: "Atlas API · Atlas migration plan",
      threadId: "errand-1",
    });
  });

  it("lists only the current Realm's Outposts while one is being chosen for a new quest", () => {
    const entries = rankQuickOpen({
      currentRealmId: "realm-personal",
      errands: sampleErrands,
      isChoosingOutpost: true,
      otherHostRealms: sampleOtherHostRealms,
      outposts: sampleOutposts,
      query: "",
      quests: sampleQuests,
      recentQuestIds: ["quest-current"],
    });
    expect(entries.map((entry) => ({ tag: entry._tag, title: entry.title }))).toEqual([
      { tag: "Outpost", title: "Atlas Core" },
    ]);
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

    expect(quickOpenKeyActionOf(enterKey, true)).toBe("open");
    // Command or Control with Enter behaves as Enter (realm-workspaces, task 11).
    expect(quickOpenKeyActionOf(modEnterKey, true)).toBe("open");
    expect(quickOpenKeyActionOf(enterKey, false)).toBeNull();
    expect(quickOpenKeyActionOf(modEnterKey, false)).toBeNull();
    expect(quickOpenKeyActionOf(escapeKey, false)).toBe("close");
    expect(quickOpenKeyActionOf(downKey, false)).toBe("next");
    expect(quickOpenKeyActionOf(upKey, false)).toBe("previous");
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

  it("renders recent quests and each action once with its shortcut", () => {
    const markup = renderToStaticMarkup(
      createElement(QuickOpenModal, {
        currentRealmId: "realm-personal",
        isVisible: true,
        onClose: noop,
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
    expect(markup).toContain("↵");
    expect(markup).not.toContain("split");
    // A plain test window is neither the desktop app nor a Mac, so the hints read Control chords.
    for (const action of quickOpenActions) {
      expect(markup.split(`>${action.label}<`).length - 1).toBe(1);
    }
    expect(markup).toContain("Open the Inbox");
  });

  it("names the Inbox on narrow windows too", () => {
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
        recentQuestIds: ["quest-current"],
      }),
    );
    for (const action of quickOpenActions) {
      expect(markup.split(`>${action.label}<`).length - 1).toBe(1);
    }
    expect(markup).toContain("Open the Inbox");
  });

  it("keeps an empty field to the recently opened quests and the actions, without the Realm's errands", () => {
    const markup = renderToStaticMarkup(
      createElement(QuickOpenModal, {
        currentRealmId: "realm-personal",
        errands: sampleErrands,
        isVisible: true,
        onClose: noop,
        onSelect: noop,
        otherHostRealms: [],
        outposts: [],
        quests: sampleQuests,
        recentQuestIds: ["quest-current"],
      }),
    );
    expect(markup).toContain("Recent");
    expect(markup).toContain("Actions");
    expect(markup).not.toContain("Draft the changelog");
  });

  it("renders the Outpost chooser and its empty state while an Outpost is being chosen", () => {
    const markup = renderToStaticMarkup(
      createElement(QuickOpenModal, {
        currentRealmId: "realm-personal",
        isChoosingOutpost: true,
        isVisible: true,
        onClose: noop,
        onSelect: noop,
        otherHostRealms: [],
        outposts: sampleOutposts,
        quests: [],
        recentQuestIds: [],
      }),
    );
    expect(markup).toContain("Choose the Outpost for the new quest");
    expect(markup).toContain("Atlas Core");
    expect(markup).not.toContain("Actions");

    const empty = renderToStaticMarkup(
      createElement(QuickOpenModal, {
        currentRealmId: "realm-personal",
        isChoosingOutpost: true,
        isVisible: true,
        onClose: noop,
        onSelect: noop,
        otherHostRealms: [],
        outposts: sampleOutposts.filter((outpost) => outpost.realmId !== "realm-personal"),
        quests: [],
        recentQuestIds: [],
      }),
    );
    expect(empty).toContain("This Realm has no Outposts.");
  });

  it("reports a refusal inside the window", () => {
    const markup = renderToStaticMarkup(
      createElement(QuickOpenModal, {
        currentRealmId: "realm-personal",
        failure: "The host refused the quest start.",
        isVisible: true,
        onClose: noop,
        onSelect: noop,
        otherHostRealms: [],
        outposts: [],
        quests: [],
        recentQuestIds: [],
      }),
    );
    expect(markup).toContain("The host refused the quest start.");
    expect(markup).toContain('role="alert"');
  });

  it("keeps a named button that closes the centered window", async () => {
    const onClose = vi.fn();
    const page = await mount(
      createElement(QuickOpenModal, {
        currentRealmId: "realm-personal",
        isVisible: true,
        onClose,
        onSelect: noop,
        otherHostRealms: [],
        outposts: [],
        quests: [],
        recentQuestIds: [],
      }),
    );
    press(buttonOf(page, "Close Quick open (Esc)"));
    expect(onClose).toHaveBeenCalledOnce();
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

describe("saying why Quick open lists nothing", () => {
  const chooser = { currentRealmId: "realm-personal", isChoosingOutpost: true };

  it("tells a Realm without Outposts from words matching none of them", () => {
    const elsewhere = sampleOutposts.filter((outpost) => outpost.realmId !== "realm-personal");
    expect(emptyResultsTextOf({ ...chooser, outposts: elsewhere })).toBe("This Realm has no Outposts.");
    expect(emptyResultsTextOf({ ...chooser, outposts: sampleOutposts })).toBe("No matching Outposts.");
  });

  it("names everything searched outside the Outpost chooser", () => {
    expect(emptyResultsTextOf({ currentRealmId: "realm-personal", outposts: sampleOutposts })).toBe(
      "No matching quests, errands, Outposts, Realms, or actions.",
    );
  });
});
