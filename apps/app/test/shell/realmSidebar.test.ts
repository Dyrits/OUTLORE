import type {
  MissionId,
  MissionSummary,
  RealmActivity,
  RealmActivityRow,
  ThreadId,
  WorkspaceChoice,
  WorkspaceId,
} from "@outlore/contracts";
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../src/foundation/theme";
import { quickOpenShortcutLabelOf, shortcutPlatformOf } from "../../src/shell/quickOpen/quickOpenShortcuts";
import { RealmSidebar, type RealmSidebarProps } from "../../src/shell/realmSidebar";
import { ActivitySection } from "../../src/shell/realmSidebar/activitySection";
import { filterOutposts, type OutpostLineItem, orderOutpostLine } from "../../src/shell/realmSidebar/outpostLineRules";
import { WorkshopMenu } from "../../src/shell/realmSidebar/workshopMenu";

const findAll = (node: ReactNode, matches: (props: Record<string, unknown>) => boolean): ReactElement[] => {
  if (!isValidElement(node)) return Array.isArray(node) ? node.flatMap((child) => findAll(child, matches)) : [];
  const props = node.props as Record<string, unknown>;
  return [...(matches(props) ? [node] : []), ...findAll(props.children as ReactNode, matches)];
};

const workspaceId = (value: string) => value as WorkspaceId;
const missionId = (value: string) => value as MissionId;
const threadId = (value: string) => value as ThreadId;
const noop = () => {};
const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };

const outpostItem = (
  id: string,
  name: string,
  lastActivityAt: number,
  pinnedAt: number | null = null,
): OutpostLineItem => ({
  id: workspaceId(id),
  lastActivityAt,
  name,
  pinnedAt,
});

const workspaceChoice = (id: string, name: string, pinnedAt: number | null = null): WorkspaceChoice => ({
  id: workspaceId(id),
  name,
  path: `/code/${name.toLowerCase()}`,
  pinnedAt,
});

const missionFixture = (
  id: string,
  title: string,
  pinnedAt: number | null,
  outpost: { readonly id: string; readonly name: string } | null,
  lastActivityAt: number,
): MissionSummary => ({
  budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
  consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zeroTokens, turns: 1, unpricedTurns: 0 },
  harness: "claude",
  id: missionId(id),
  isEmpty: false,
  isTitleByUser: true,
  lastActivityAt,
  lastExchange: { owner: null, reply: null },
  model: "default",
  pinnedAt,
  prompt: null,
  ritual: null,
  runningCount: 0,
  state: "Resting",
  threadCount: 1,
  title,
  topThreadId: threadId(`top-${id}`),
  usage: zeroTokens,
  workspaceId: outpost === null ? null : workspaceId(outpost.id),
  workspaceName: outpost === null ? null : outpost.name,
});

const activityRow = (
  id: string,
  title: string,
  state: RealmActivityRow["state"],
  since: number,
  outpost: { readonly id: string; readonly name: string } | null = null,
  errandCount = 0,
): RealmActivityRow => ({
  errandCount,
  isErrand: false,
  missionId: missionId(id),
  outpostId: outpost === null ? null : workspaceId(outpost.id),
  outpostName: outpost === null ? null : outpost.name,
  since,
  state,
  threadId: threadId(`thread-${id}`),
  title,
});

describe("ordering the Outposts line", () => {
  it("places pinned Outposts before unpinned ones and caps the visible row at four with an overflow count", () => {
    const ordered = orderOutpostLine([
      outpostItem("recent-1", "Recent One", 500),
      outpostItem("pin-old", "Pinned Old", 100, 1000),
      outpostItem("recent-3", "Recent Three", 300),
      outpostItem("pin-new", "Pinned New", 50, 2000),
      outpostItem("recent-2", "Recent Two", 400),
      outpostItem("recent-4", "Recent Four", 200),
    ]);
    expect(ordered.visible.map((item) => item.id)).toEqual(["pin-new", "pin-old", "recent-1", "recent-2"]);
    expect(ordered.overflowCount).toBe(2);
    expect(ordered.all.map((item) => item.id)).toEqual([
      "pin-new",
      "pin-old",
      "recent-1",
      "recent-2",
      "recent-3",
      "recent-4",
    ]);
  });

  it("breaks equal pin times and equal activity times deterministically by name then id", () => {
    const ordered = orderOutpostLine([
      outpostItem("pin-b", "Beta", 10, 500),
      outpostItem("pin-a", "Alpha", 10, 500),
      outpostItem("rec-2", "Delta", 100),
      outpostItem("rec-1", "Delta", 100),
      outpostItem("rec-0", "Charlie", 100),
    ]);
    expect(ordered.all.map((item) => item.id)).toEqual(["pin-a", "pin-b", "rec-0", "rec-1", "rec-2"]);
    expect(ordered.overflowCount).toBe(1);
  });
});

describe("filtering Outposts", () => {
  const sample = [
    outpostItem("outpost-1", "Outlore Service", 300),
    outpostItem("outpost-2", "Mobile App", 200),
    outpostItem("outpost-3", "Design Docs", 100),
  ];

  it("matches Outpost names with a case-insensitive substring check", () => {
    expect(filterOutposts(sample, "APP").map((item) => item.id)).toEqual(["outpost-2"]);
    expect(filterOutposts(sample, "  outlore ").map((item) => item.id)).toEqual(["outpost-1"]);
  });

  it("returns every Outpost when the query is empty and none when nothing matches", () => {
    expect(filterOutposts(sample, "   ")).toEqual(sample);
    expect(filterOutposts(sample, "missing")).toEqual([]);
  });
});

describe("rendering the Realm sidebar", () => {
  const now = 1_700_000_000_000;
  const renderSidebar = (overrides: Partial<RealmSidebarProps> = {}) =>
    renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(RealmSidebar, {
          activity: { needsYou: [], running: [] },
          hostName: "Studio Mac",
          missions: [],
          now,
          onNewQuestInOutpost: noop,
          onOpenChannel: noop,
          onOpenChronicle: noop,
          onOpenMission: noop,
          onOpenQuickOpen: noop,
          onOpenRow: noop,
          onOpenWorkshop: noop,
          outposts: [],
          realmName: "Iskios",
          ...overrides,
        }),
      ),
    );

  it("renders Needs you, Running, Pinned rows, Outposts with +N, and omits unpinned quests at rest", () => {
    const activity: RealmActivity = {
      needsYou: [activityRow("m-attn", "Approve release notes", "Attention", now - 5 * 60_000)],
      running: [
        activityRow("m-run", "Index search tables", "Underway", now - 2 * 60_000, { id: "outpost-1", name: "Core" }, 3),
      ],
    };
    const missions: ReadonlyArray<MissionSummary> = [
      missionFixture("m-pin", "Architecture roadmap", now - 5_000, { id: "outpost-1", name: "Core" }, now - 10_000),
      missionFixture("m-rest", "Quiet backlog quest", null, { id: "outpost-2", name: "Docs" }, now - 20_000),
    ];
    const outposts: ReadonlyArray<WorkspaceChoice> = [
      workspaceChoice("outpost-1", "Core", now - 1_000),
      workspaceChoice("outpost-2", "Docs"),
      workspaceChoice("outpost-3", "Design"),
      workspaceChoice("outpost-4", "Infra"),
      workspaceChoice("outpost-5", "Mobile"),
      workspaceChoice("outpost-6", "Billing"),
    ];
    const markup = renderSidebar({
      activity,
      bottomSlot: createElement("span", null, "CrestPillSlot"),
      chronicleAttentionCount: 4,
      missions,
      outposts,
      selectedMissionId: missionId("m-pin"),
      selectedThreadId: threadId("thread-m-run"),
      usageSlot: createElement("span", null, "UsageRingSlot"),
    });

    for (const expected of [
      "Iskios",
      "Studio Mac",
      "UsageRingSlot",
      "Chronicle, 4 unread",
      "Search…",
      quickOpenShortcutLabelOf("quick-open", shortcutPlatformOf()),
      "Needs you",
      "Approve release notes",
      'aria-label="Approve release notes, Attention, Borderlands, 5 minutes ago"',
      "Borderlands · 5 minutes ago",
      "Running",
      "Index search tables",
      'aria-label="Index search tables, Underway, Core, 2 minutes ago, 3 errands"',
      "Core · 2 minutes ago",
      "3 errands",
      "Pinned",
      "Architecture roadmap",
      'aria-label="Architecture roadmap, Resting, Core"',
      "Outposts",
      "+2",
      "CrestPillSlot",
      "Workshop",
    ]) {
      expect(markup).toContain(expected);
    }
    expect(markup).not.toContain("Quiet backlog quest");

    let sidebarTree: ReactNode = null;
    renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(() => {
          sidebarTree = RealmSidebar({
            activity,
            hostName: "Studio Mac",
            missions,
            now,
            onNewQuestInOutpost: noop,
            onOpenChannel: noop,
            onOpenChronicle: noop,
            onOpenMission: noop,
            onOpenQuickOpen: noop,
            onOpenRow: noop,
            onOpenWorkshop: noop,
            outposts,
            realmName: "Iskios",
            selectedMissionId: missionId("m-pin"),
            selectedThreadId: threadId("thread-m-run"),
          });
          return null;
        }),
      ),
    );
    const pinnedSection = findAll(sidebarTree, (props) => "selectedMissionId" in props && "missions" in props)[0];
    expect(pinnedSection).toBeDefined();
    let pinnedTree: ReactNode = null;
    if (pinnedSection !== undefined) {
      const PinnedComponent = pinnedSection.type as (props: unknown) => ReactNode;
      renderToStaticMarkup(
        createElement(
          ThemeProvider,
          null,
          createElement(() => {
            pinnedTree = PinnedComponent(pinnedSection.props);
            return null;
          }),
        ),
      );
    }
    const pinRows = findAll(
      pinnedTree,
      (props) =>
        props.accessibilityRole === "button" &&
        typeof props.accessibilityLabel === "string" &&
        props.accessibilityLabel.startsWith("Architecture roadmap"),
    );
    const firstPin = pinRows[0];
    expect(firstPin).toBeDefined();
    expect(
      firstPin === undefined
        ? false
        : (firstPin.props as { accessibilityState?: { selected?: boolean } }).accessibilityState?.selected,
    ).toBe(true);

    let activityTree: ReactNode = null;
    renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(() => {
          activityTree = ActivitySection({
            activity,
            now,
            onOpenRow: noop,
            selectedThreadId: threadId("thread-m-run"),
          });
          return null;
        }),
      ),
    );
    const groups = findAll(activityTree, (props) => Array.isArray(props.rows));
    const runningGroup = groups.find((group) => (group.props as { heading?: string }).heading === "Running");
    expect(runningGroup).toBeDefined();
    let groupTree: ReactNode = null;
    if (runningGroup !== undefined) {
      const GroupComponent = runningGroup.type as (props: unknown) => ReactNode;
      renderToStaticMarkup(
        createElement(
          ThemeProvider,
          null,
          createElement(() => {
            groupTree = GroupComponent(runningGroup.props);
            return null;
          }),
        ),
      );
    }
    const runningRows = findAll(
      groupTree,
      (props) =>
        props.accessibilityRole === "button" &&
        typeof props.accessibilityLabel === "string" &&
        props.accessibilityLabel.startsWith("Index search tables"),
    );
    const firstRunning = runningRows[0];
    expect(firstRunning).toBeDefined();
    expect(
      firstRunning === undefined
        ? false
        : (firstRunning.props as { accessibilityState?: { selected?: boolean } }).accessibilityState?.selected,
    ).toBe(true);
  });

  it("shows a quiet hint for each empty section instead of hiding its label", () => {
    const markup = renderSidebar();
    for (const heading of ["Needs you", "Running", "Pinned", "Outposts"]) expect(markup).toContain(heading);
    expect(markup).toContain("Nothing waits.");
    expect(markup).toContain("Nothing runs.");
    expect(markup).toContain("Nothing pinned.");
  });

  it("keeps the Outposts line with the Borderlands and Rituals chips even when the Realm has no Outpost", () => {
    const markup = renderSidebar({ onNewOutpost: noop });
    for (const expected of ["Outposts", 'aria-label="Borderlands"', 'aria-label="Rituals"']) {
      expect(markup).toContain(expected);
    }
    // The Outposts line carries no page shortcuts anymore: Lore and the Archive live on the Workshop's menu.
    expect(markup).not.toContain('aria-label="Lore"');
    expect(markup).not.toContain('aria-label="Archive"');
  });

  it("offers to unpin a pinned quest only when it is told how", () => {
    const pinned = [missionFixture("m-pin", "Roadmap", 5, null, 1)];
    expect(renderSidebar({ missions: pinned })).not.toContain("Unpin Roadmap");
    expect(renderSidebar({ missions: pinned, onUnpinQuest: noop })).toContain('aria-label="Unpin Roadmap"');
  });

  it("leaves the search field out until Quick open can be opened", () => {
    expect(renderSidebar({ onOpenQuickOpen: undefined })).not.toContain("Search…");
    expect(renderSidebar({ onOpenQuickOpen: noop })).toContain("Search…");
  });

  it("says when the host of the Realm is unreachable", () => {
    expect(renderSidebar({ isUnreachable: true })).toContain("Studio Mac is unreachable.");
    expect(renderSidebar()).not.toContain("is unreachable");
  });

  it("shows a refusal once, above the floating dock, and the usage ring only where it is given", () => {
    const markup = renderSidebar({
      notice: "The host refused the quest start.",
      usageSlot: createElement("span", null, "UsageRingSlot"),
    });
    expect(markup).toContain("The host refused the quest start.");
    expect(markup.split("The host refused the quest start.").length - 1).toBe(1);
    expect(renderSidebar().indexOf("UsageRingSlot")).toBe(-1);
  });

  it("carries Lore and the Archive on the Workshop's menu, beside the Workshop itself", () => {
    const markup = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(WorkshopMenu, {
          onClose: noop,
          onOpenArchive: noop,
          onOpenLore: noop,
          onOpenWorkshop: noop,
          trigger: { current: null },
        }),
      ),
    );
    for (const expected of ['aria-label="Workshop"', 'aria-label="Lore"', 'aria-label="Archive"']) {
      expect(markup).toContain(expected);
    }
  });

  it("keeps the Workshop on its menu when Lore and the Archive cannot be opened", () => {
    const markup = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(WorkshopMenu, { onClose: noop, onOpenWorkshop: noop, trigger: { current: null } }),
      ),
    );
    expect(markup).toContain('aria-label="Workshop"');
    expect(markup).not.toContain('aria-label="Lore"');
    expect(markup).not.toContain('aria-label="Archive"');
  });

  it("holds the Workshop's items in a menu", () => {
    const markup = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(WorkshopMenu, { onClose: noop, onOpenWorkshop: noop, trigger: { current: null } }),
      ),
    );
    expect(markup).toMatch(/aria-label="Workshop menu"[^>]*role="menu"|role="menu"[^>]*aria-label="Workshop menu"/);
  });

  it("shows the usage ring once", () => {
    const markup = renderSidebar({ usageSlot: createElement("span", null, "UsageRingSlot") });
    expect(markup.split("UsageRingSlot")).toHaveLength(2);
  });
});
