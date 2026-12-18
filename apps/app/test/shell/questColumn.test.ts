import {
  type MissionDetail,
  MissionId,
  type MissionSummary,
  type Request,
  RitualId,
  ThreadId,
  type ThreadSummary,
  type ThreadView,
  WorkspaceId,
} from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { act, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { ServiceClient } from "../../src/foundation/client";
import { archivedMissions, listedMissions } from "../../src/foundation/queries";
import { ThemeProvider } from "../../src/foundation/theme";
import { useServiceQuery } from "../../src/foundation/useServiceQuery";
import { QuestColumn, type QuestColumnProps } from "../../src/shell/columns/questColumn";
import { isQuestGone, questRowsOf } from "../../src/shell/columns/questColumnRows";
import { chooseStatusChoices, defaultStatusChoices } from "../../src/shell/panelList/statusChoices";
import { statusOrder } from "../../src/shell/panelList/statusGroups";
import { flush } from "../fixtures/fakeRealmHost";
import { createStandInRoot } from "../fixtures/standInRoot";

afterEach(() => chooseStatusChoices("quests", defaultStatusChoices));

const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const noExchange = { owner: null, reply: null };
const outpostId = WorkspaceId.make("outpost-a");
const noop = () => {};

const questOf = (id: string, overrides: Partial<MissionSummary> = {}): MissionSummary => ({
  budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
  consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zeroTokens, turns: 1, unpricedTurns: 0 },
  harness: "claude",
  id: MissionId.make(id),
  isEmpty: false,
  isTitleByUser: true,
  lastActivityAt: 2_000,
  lastExchange: noExchange,
  model: "default",
  prompt: null,
  ritual: null,
  runningCount: 0,
  state: "Resting",
  threadCount: 1,
  title: `Quest ${id}`,
  topThreadId: ThreadId.make(`top-${id}`),
  usage: zeroTokens,
  workspaceId: outpostId,
  workspaceName: "Outpost A",
  ...overrides,
});

const ritualOf = (id: string): MissionSummary => ({
  ...questOf(id),
  ritual: {
    id: RitualId.make(`ritual-${id}`),
    isOn: true,
    lastRunAt: null,
    lastRunState: null,
    nextRunAt: null,
    originMissionId: null,
    schedule: { _tag: "Daily", time: "07:00" },
  },
});

const threadActions = { canOpenBeneath: false, canResume: false, canStop: false, isInTurn: false };

const threadViewOf = (mission: MissionSummary, overrides: Partial<ThreadView> = {}): ThreadView => ({
  accountId: null,
  accountLabel: "",
  actions: threadActions,
  blocker: null,
  depth: 0,
  effort: "default",
  failure: null,
  harness: "claude",
  id: mission.topThreadId,
  model: "default",
  ownCopy: null,
  parentId: null,
  state: "Resting",
  title: mission.title,
  turnHarness: null,
  turnModel: null,
  waitingCount: 0,
  workspace: null,
  ...overrides,
});

const threadSummaryOf = (mission: MissionSummary): ThreadSummary => ({
  depth: 0,
  harness: "claude",
  id: mission.topThreadId,
  isAside: false,
  isEmpty: false,
  isOpenedByAgent: false,
  lastActivityAt: mission.lastActivityAt,
  lastExchange: noExchange,
  model: "default",
  openedAt: 1_000,
  parentId: null,
  shownState: "Resting",
  state: "Resting",
  title: mission.title,
  waitingCount: 0,
});

const detailOf = (mission: MissionSummary, overrides: Partial<MissionDetail> = {}): MissionDetail => ({
  activities: [],
  budgetEvents: [],
  budgetStop: null,
  chatter: [],
  handovers: [],
  loreChanges: [],
  loreGauge: { count: 0, isOverWarning: false, tokens: 0, warningPercent: 80, windowTokens: 200_000 },
  messages: [],
  mission,
  questions: [],
  suggestions: [],
  thread: threadViewOf(mission),
  threads: [threadSummaryOf(mission)],
  ...overrides,
});

/** What the fake host holds: the listings the column reads, and the detail it answers for each quest. */
type ColumnWorld = {
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly archived: ReadonlyArray<MissionSummary>;
  readonly details: Readonly<Record<string, MissionDetail>>;
};

/** A fake host answering what the quest column asks: both listings, each quest's own read, and its buttons' requests. */
const connectColumnHost = async (world: ColumnWorld) => {
  let handlers: TransportHandlers | null = null;
  const open: OpenTransport = (next) => {
    handlers = next;
    queueMicrotask(next.onOpen);
    return {
      close: () => {},
      isOpen: true,
      send: (raw) => {
        const frame = JSON.parse(raw) as { readonly id: string; readonly request: Request };
        queueMicrotask(() => {
          const succeed = (value: unknown) =>
            handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value }));
          const refuse = (message: string) =>
            handlers?.onText(JSON.stringify({ _tag: "Failure", error: { kind: "NotFound", message }, id: frame.id }));
          if (frame.request._tag === "ListMissions") {
            succeed(
              frame.request.isArchived
                ? { missions: world.archived, workspaces: [] }
                : { missions: world.missions, workspaces: [] },
            );
          } else if (frame.request._tag === "ReadMission") {
            const detail = world.details[frame.request.missionId];
            if (detail === undefined) refuse("No such mission.");
            else succeed(detail);
          } else if (frame.request._tag === "ReadThreadAnchors") {
            succeed([]);
          } else if (frame.request._tag === "ReopenMission") {
            succeed(null);
          } else if (frame.request._tag === "StartEmptyQuest") {
            succeed({ missionId: "quest-started", threadId: "top-quest-started" });
          } else {
            refuse(`No answer for ${frame.request._tag}.`);
          }
        });
      },
    };
  };
  return { client: await ServiceClient.connectThrough(open, "column-host") };
};

/**
 * Reads the given requests into the shared query cache, so the static render that follows can draw their answers: the
 * test setup renders static markup, where effects do not run and no query would load by itself.
 */
function QueryProbe({ client, requests }: { client: ServiceClient; requests: ReadonlyArray<Request> }) {
  useServiceQuery(client, requests[0] ?? null);
  useServiceQuery(client, requests[1] ?? null);
  useServiceQuery(client, requests[2] ?? null);
  useServiceQuery(client, requests[3] ?? null);
  useServiceQuery(client, requests[4] ?? null);
  return null;
}

const prime = async (client: ServiceClient, requests: ReadonlyArray<Request>) => {
  const root = createStandInRoot();
  root.render(createElement(QueryProbe, { client, requests }));
  await act(async () => {
    await flush();
  });
  root.unmount();
};

const columnMarkupOf = (client: ServiceClient, overrides: Partial<QuestColumnProps> = {}) =>
  renderToStaticMarkup(
    createElement(
      ThemeProvider,
      null,
      createElement(QuestColumn, {
        client,
        onBack: noop,
        onClose: noop,
        onOpenMission: noop,
        onOpenQuest: noop,
        onOpenThread: noop,
        outpostId,
        questId: null,
        tabMemory: { current: null },
        ...overrides,
      }),
    ),
  );

const readOf = (mission: MissionSummary, threadId: ThreadId | null): Request => ({
  _tag: "ReadMission",
  missionId: mission.id,
  threadId,
});

describe("reading the quest column's rows", () => {
  it("takes the Outpost's quests only, leaving Rituals and other Outposts' quests out", () => {
    const otherOutpost = questOf("far", { workspaceId: WorkspaceId.make("outpost-b") });
    const rows = questRowsOf([questOf("calm"), ritualOf("dawn"), otherOutpost], [], "outpost-a");
    expect(rows.map((row) => row.id)).toEqual(["calm"]);
  });

  it("takes the Borderlands' quests when no Outpost is given", () => {
    const borderlands = questOf("wild", { workspaceId: null, workspaceName: null });
    expect(questRowsOf([borderlands, questOf("calm")], [], null).map((row) => row.id)).toEqual(["wild"]);
  });

  it("adds the archived quests as rows of their own status", () => {
    const rows = questRowsOf([questOf("calm")], [questOf("gone", { state: "Archived" })], "outpost-a");
    expect(rows.map((row) => [row.id, row.status])).toEqual([
      ["calm", "Resting"],
      ["gone", "Archived"],
    ]);
  });

  it("reads a row's state, latest reply and latest activity off its quest", () => {
    const quest = questOf("busy", {
      lastActivityAt: 5_000,
      lastExchange: { owner: null, reply: "Waiting on you." },
      state: "Waiting",
    });
    expect(questRowsOf([quest], [], "outpost-a")).toEqual([
      { at: 5_000, id: "busy", news: "Waiting on you.", status: "Waiting", title: "Quest busy" },
    ]);
  });

  it("tells a quest that no longer exists from one that is still there", () => {
    expect(isQuestGone("NotFound")).toBe(true);
    expect(isQuestGone("ExecutionFailure")).toBe(false);
    expect(isQuestGone(null)).toBe(false);
  });
});

describe("rendering the quest column's list", () => {
  it("draws the quests under the search field, the filter and the New quest icon, with only Close when the host offers no fold or expand", async () => {
    const world: ColumnWorld = {
      archived: [questOf("gone", { state: "Archived" })],
      details: {},
      missions: [questOf("calm"), questOf("done", { lastActivityAt: 3_000, state: "Fulfilled" })],
    };
    const { client } = await connectColumnHost(world);
    await prime(client, [listedMissions]);
    const markup = columnMarkupOf(client);
    for (const expected of ['aria-label="Resting, 1"', 'aria-label="Fulfilled, 1"', "Quest calm"]) {
      expect(markup).toContain(expected);
    }
    // One toolbar row: the search field first, then the filter, then the sword with a plus that starts a quest. The
    // icon names itself for a screen reader and draws no words.
    const toolbar = ['aria-label="Search this list"', 'aria-label="Filter statuses"', 'aria-label="New quest"'];
    expect(toolbar.map((label) => markup.indexOf(label))).toEqual(
      toolbar.map((label) => markup.indexOf(label)).toSorted((first, second) => first - second),
    );
    for (const label of toolbar) expect(markup).toContain(label);
    expect(markup).not.toContain(">New quest<");
    expect(markup).toContain('aria-label="Close the quest panel"');
    expect(markup).not.toContain('aria-label="Expand the quest"');
    expect(markup).not.toContain('aria-label="Fold the quest"');
    // The archived quests are read only while the list shows their status.
    expect(markup).not.toContain("Quest gone");
    client.close();
  });

  it("draws Expand and Fold beside Close when the host offers them", async () => {
    const { client } = await connectColumnHost({ archived: [], details: {}, missions: [questOf("calm")] });
    await prime(client, [listedMissions]);
    const markup = columnMarkupOf(client, { onExpand: noop, onFold: noop });
    for (const expected of [
      'aria-label="Expand the quest"',
      'aria-label="Fold the quest"',
      'aria-label="Close the quest panel"',
    ]) {
      expect(markup).toContain(expected);
    }
    client.close();
  });

  it("draws Shrink in place of Expand and Fold while the column has all the room", async () => {
    const { client } = await connectColumnHost({ archived: [], details: {}, missions: [questOf("calm")] });
    await prime(client, [listedMissions]);
    const markup = columnMarkupOf(client, { onShrink: noop });
    expect(markup).toContain('aria-label="Shrink the quest"');
    expect(markup).toContain('aria-label="Close the quest panel"');
    expect(markup).not.toContain('aria-label="Expand the quest"');
    expect(markup).not.toContain('aria-label="Fold the quest"');
    client.close();
  });

  it("draws the archived quests once their status is shown", async () => {
    chooseStatusChoices("quests", { folded: [], shown: statusOrder });
    const { client } = await connectColumnHost({
      archived: [questOf("gone", { state: "Archived" })],
      details: {},
      missions: [],
    });
    await prime(client, [listedMissions, archivedMissions]);
    const markup = columnMarkupOf(client);
    expect(markup).toContain('aria-label="Archived, 1"');
    expect(markup).toContain("Quest gone");
    client.close();
  });

  it("says its own words when the Outpost holds no quest", async () => {
    const { client } = await connectColumnHost({ archived: [], details: {}, missions: [] });
    await prime(client, [listedMissions]);
    expect(columnMarkupOf(client)).toContain("No quest here yet.");
    client.close();
  });
});

describe("rendering an open quest in the column", () => {
  const openedQuest = questOf("calm");
  const world: ColumnWorld = {
    archived: [],
    details: { calm: detailOf(openedQuest) },
    missions: [openedQuest],
  };
  const requestsOf = (mission: MissionSummary): ReadonlyArray<Request> => [
    readOf(mission, null),
    readOf(mission, mission.topThreadId),
    { _tag: "ReadThreadAnchors", threadId: mission.topThreadId },
  ];

  it("draws the back arrow, the quest's own tabs without Errands, and only Close without a fold or expand", async () => {
    const { client } = await connectColumnHost(world);
    await prime(client, requestsOf(openedQuest));
    const markup = columnMarkupOf(client, { questId: openedQuest.id });
    expect(markup).toContain('aria-label="Back to the quest list"');
    expect(markup).toContain("Quest calm");
    expect(markup).toContain(">Missives<");
    expect(markup).toContain(">Quest<");
    expect(markup).toContain(">Companions<");
    expect(markup).not.toContain(">Errands<");
    expect(markup).toContain('aria-label="Close the quest panel"');
    expect(markup).not.toContain('aria-label="Expand the quest"');
    expect(markup).not.toContain('aria-label="Fold the quest"');
    client.close();
  });

  it("draws Expand and Fold beside Close when the host offers them", async () => {
    const { client } = await connectColumnHost(world);
    await prime(client, requestsOf(openedQuest));
    const markup = columnMarkupOf(client, { onExpand: noop, onFold: noop, questId: openedQuest.id });
    for (const expected of [
      'aria-label="Expand the quest"',
      'aria-label="Fold the quest"',
      'aria-label="Close the quest panel"',
    ]) {
      expect(markup).toContain(expected);
    }
    client.close();
  });

  it("says an archived quest is archived and offers Restore above its conversation", async () => {
    const archived = questOf("calm", { state: "Archived" });
    const { client } = await connectColumnHost({
      archived: [],
      details: { calm: detailOf(archived) },
      missions: [],
    });
    await prime(client, requestsOf(archived));
    const markup = columnMarkupOf(client, { questId: archived.id });
    expect(markup).toContain("This quest is archived.");
    expect(markup).toContain("Restore");
    client.close();
  });

  it("draws nothing of a quest whose read says it is gone", async () => {
    const gone = questOf("calm");
    const { client } = await connectColumnHost({ archived: [], details: {}, missions: [] });
    // The probe's own read fails, so the cache holds the refusal the column reads.
    await prime(client, [readOf(gone, null)]);
    const markup = columnMarkupOf(client, { questId: gone.id });
    expect(markup).not.toContain("Quest calm");
    client.close();
  });
});
