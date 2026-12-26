import { type MissionSummary, RitualId, ThreadId, type ThreadSummary } from "@outlore/contracts";
import type { OpenTransport } from "@outlore/controller";
import { createElement } from "react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ServiceClient } from "../../src/foundation/client";
import { GroupedRow } from "../../src/shell/groupedList";
import { QuestTreeLines, RitualLine } from "../../src/shell/questListRows";
import { ActionMenu } from "../../src/ui/actionMenu";
import { missionSummaryOf } from "../fixtures/missionSummary";
import { buttonLabelsOf, markupOf, nestedButtonCountOf } from "../fixtures/renderedButtons";

const noop = () => {};

const missionFixture = (changes: Partial<MissionSummary> = {}): MissionSummary =>
  missionSummaryOf("quest", null, {
    lastActivityAt: 0,
    title: "Roadmap",
    topThreadId: ThreadId.make("top"),
    ...changes,
  });

const threadFixture = (id: string, title: string, parentId: string | null, depth: number): ThreadSummary => ({
  depth,
  harness: "claude",
  id: ThreadId.make(id),
  isAside: false,
  isOpenedByAgent: false,
  lastActivityAt: 0,
  lastExchange: { owner: null, reply: null },
  model: "default",
  openedAt: 0,
  parentId: parentId === null ? null : ThreadId.make(parentId),
  shownState: "Resting",
  state: "Resting",
  title,
  waitingCount: 0,
});

const ritual: NonNullable<MissionSummary["ritual"]> = {
  id: RitualId.make("ritual"),
  isOn: true,
  lastRunAt: null,
  lastRunState: "Underway",
  nextRunAt: null,
  originMissionId: null,
  schedule: { _tag: "Daily", time: "07:00" },
};

let fakeClient: ServiceClient;

beforeAll(async () => {
  const openFakeTransport: OpenTransport = (handlers) => {
    queueMicrotask(handlers.onOpen);
    return { close: noop, isOpen: true, send: noop };
  };
  fakeClient = await ServiceClient.connectThrough(openFakeTransport, "fixture-host");
});

afterAll(() => {
  fakeClient.close();
});

const drawQuest = (mission: MissionSummary, isArchived = false) =>
  markupOf(
    createElement(QuestTreeLines, {
      client: fakeClient,
      collapsed: new Set<string>(),
      isArchived,
      mission,
      now: 0,
      onOpen: noop,
      onOpenThread: noop,
      onToggle: noop,
      shouldShowAgentThreads: true,
    }),
  );

const drawRitual = () =>
  markupOf(
    createElement(RitualLine, {
      client: fakeClient,
      collapsed: new Set<string>(),
      isOutpostArchived: false,
      mission: missionFixture({ ritual, threadCount: 3, title: "Digest" }),
      now: 0,
      onOpen: noop,
      onOpenThread: noop,
      onToggle: noop,
      shouldShowAgentThreads: true,
      threads: [
        threadFixture("top", "Digest", null, 0),
        threadFixture("run", "First run", "top", 1),
        threadFixture("child", "Follow-up", "run", 2),
      ],
    }),
  );

describe("drawing the rows that carry a button beside their own", () => {
  const rows = {
    "phone Outpost": () =>
      markupOf(
        createElement(GroupedRow, {
          accessibilityLabel: "Forge. 2 quests",
          aside: createElement(ActionMenu, { accessibilityLabel: "Forge actions", actions: [] }),
          note: "2 quests",
          onPress: noop,
          title: "Forge",
        }),
      ),
    quest: () => drawQuest(missionFixture({ threadCount: 2 })),
    "Ritual and its runs": drawRitual,
  };

  for (const [kind, drawRow] of Object.entries(rows))
    it(`holds no button inside another on the ${kind} row`, () => {
      const markup = drawRow();
      expect(buttonLabelsOf(markup).length).toBeGreaterThan(1);
      expect(nestedButtonCountOf(markup)).toBe(0);
    });

  it("offers a quest's row, its fold and its Archive, in the order the keyboard reaches them", () => {
    expect(buttonLabelsOf(drawQuest(missionFixture({ threadCount: 2 })))).toEqual([
      "Roadmap",
      "Collapse Roadmap",
      "Archive Roadmap",
    ]);
  });

  it("offers Delete in place of Archive for an empty quest", () => {
    expect(buttonLabelsOf(drawQuest(missionFixture({ isEmpty: true })))).toEqual(["Roadmap", "Delete Roadmap"]);
  });

  it("offers nothing beside an archived quest's row", () => {
    expect(buttonLabelsOf(drawQuest(missionFixture(), true))).toEqual(["Roadmap"]);
  });

  it("offers a Ritual's Delete and no fold", () => {
    expect(buttonLabelsOf(drawRitual()).slice(0, 3)).toEqual(["Digest", "Delete Digest", "First run"]);
  });

  it("offers a fold on a run that has errands beneath it", () => {
    expect(buttonLabelsOf(drawRitual()).slice(2)).toEqual(["First run", "Collapse First run", "Follow-up"]);
  });
});
