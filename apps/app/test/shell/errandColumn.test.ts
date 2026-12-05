import {
  type MissionDetail,
  MissionId,
  type MissionSummary,
  type Request,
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
import { ThemeProvider } from "../../src/foundation/theme";
import { useServiceQuery } from "../../src/foundation/useServiceQuery";
import { ErrandColumn, type ErrandColumnProps } from "../../src/shell/columns/errandColumn";
import { errandRowsOf, isErrandGone } from "../../src/shell/columns/errandColumnRows";
import { chooseStatusChoices, defaultStatusChoices } from "../../src/shell/panelList/statusChoices";
import { flush } from "../fixtures/fakeRealmHost";
import { createStandInRoot } from "../fixtures/standInRoot";

afterEach(() => chooseStatusChoices("errands", defaultStatusChoices));

const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const noExchange = { owner: null, reply: null };
const questId = MissionId.make("quest-a");
const topThreadId = ThreadId.make("top-quest-a");

const questSummaryOf = (id: string, topId: string, overrides: Partial<MissionSummary> = {}): MissionSummary => ({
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
  topThreadId: ThreadId.make(topId),
  usage: zeroTokens,
  workspaceId: WorkspaceId.make("outpost-a"),
  workspaceName: "Outpost A",
  ...overrides,
});

const threadActions = { canOpenBeneath: false, canResume: false, canStop: false, isInTurn: false };

const threadViewOf = (id: string, overrides: Partial<ThreadView> = {}): ThreadView => ({
  accountId: null,
  accountLabel: "",
  actions: threadActions,
  blocker: null,
  depth: 0,
  effort: "default",
  failure: null,
  harness: "claude",
  id: ThreadId.make(id),
  model: "default",
  ownCopy: null,
  parentId: null,
  state: "Resting",
  title: `Thread ${id}`,
  turnHarness: null,
  turnModel: null,
  waitingCount: 0,
  workspace: null,
  ...overrides,
});

const threadSummaryOf = (
  id: string,
  parentId: string | null,
  overrides: Partial<ThreadSummary> = {},
): ThreadSummary => ({
  depth: parentId === null ? 0 : 1,
  harness: "claude",
  id: ThreadId.make(id),
  isAside: false,
  isEmpty: false,
  isOpenedByAgent: false,
  lastActivityAt: 2_000,
  lastExchange: noExchange,
  model: "default",
  openedAt: 1_000,
  parentId: parentId === null ? null : ThreadId.make(parentId),
  shownState: "Resting",
  state: "Resting",
  title: `Thread ${id}`,
  waitingCount: 0,
  ...overrides,
});

const detailOf = (
  mission: MissionSummary,
  overrides: Partial<Pick<MissionDetail, "thread" | "threads">> = {},
): MissionDetail => ({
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
  thread: threadViewOf(mission.topThreadId),
  threads: [threadSummaryOf(mission.topThreadId, null)],
  ...overrides,
});

/** What the fake host holds: each quest, and the detail it answers for each of the quest's threads. */
type ColumnWorld = {
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly details: Readonly<Record<string, MissionDetail>>;
};

/** A fake host answering what the errand column asks: the quest's own read, each errand's, and its buttons' requests. */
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
            succeed({ missions: world.missions, workspaces: [] });
          } else if (frame.request._tag === "ReadMission") {
            const detail = world.details[`${frame.request.missionId}|${frame.request.threadId ?? ""}`];
            if (detail === undefined) refuse("No such thread in this mission.");
            else succeed(detail);
          } else if (frame.request._tag === "ReadThreadAnchors") {
            succeed([]);
          } else if (frame.request._tag === "ReopenMission") {
            succeed(null);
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

const columnMarkupOf = (client: ServiceClient, overrides: Partial<ErrandColumnProps> = {}) =>
  renderToStaticMarkup(
    createElement(
      ThemeProvider,
      null,
      createElement(ErrandColumn, {
        client,
        missionId: null,
        onBack: () => {},
        onClose: () => {},
        onOpenMission: () => {},
        onOpenThread: () => {},
        threadId: null,
        ...overrides,
      }),
    ),
  );

const questRead: Request = { _tag: "ReadMission", missionId: questId, threadId: null };

describe("reading the errand column's rows", () => {
  it("takes every errand of the quest, nested ones and asides among them, but not the quest's own thread", () => {
    const rows = errandRowsOf([
      threadSummaryOf("top", null, { lastActivityAt: 1_000 }),
      threadSummaryOf("one", "top", { lastActivityAt: 2_000 }),
      threadSummaryOf("two", "one", { lastActivityAt: 3_000 }),
      threadSummaryOf("aside", "top", { isAside: true, lastActivityAt: 1_500 }),
    ]);
    expect(rows.map((row) => row.id)).toEqual(["one", "two", "aside"]);
  });

  it("shows an archived errand as a row of its own status", () => {
    const rows = errandRowsOf([
      threadSummaryOf("top", null),
      threadSummaryOf("errand", "top", { isArchived: true, shownState: "Resting" }),
    ]);
    expect(rows.map((row) => [row.id, row.status])).toEqual([["errand", "Archived"]]);
  });

  it("reads a row's shown state, latest reply and latest activity off its errand", () => {
    const rows = errandRowsOf([
      threadSummaryOf("top", null),
      threadSummaryOf("busy", "top", {
        lastActivityAt: 5_000,
        lastExchange: { owner: null, reply: "Still working." },
        shownState: "Waiting",
        title: "Errand busy",
      }),
    ]);
    expect(rows).toEqual([{ at: 5_000, id: "busy", news: "Still working.", status: "Waiting", title: "Errand busy" }]);
  });

  it("tells an errand that no longer exists from one that is still there", () => {
    expect(isErrandGone("No such mission.")).toBe(true);
    expect(isErrandGone("No such thread in this mission.")).toBe(true);
    expect(isErrandGone("The host is unreachable.")).toBe(false);
    expect(isErrandGone(null)).toBe(false);
  });
});

describe("rendering the errand column with no quest", () => {
  it("asks for a quest and draws only Close when the host offers no fold or expand", async () => {
    const { client } = await connectColumnHost({ details: {}, missions: [] });
    const markup = columnMarkupOf(client);
    expect(markup).toContain("Open a quest to see its errands.");
    expect(markup).toContain('aria-label="Close the errand panel"');
    expect(markup).not.toContain('aria-label="Expand the errand"');
    expect(markup).not.toContain('aria-label="Fold the errand"');
    client.close();
  });

  it("draws Expand and Fold beside Close when the host offers them", async () => {
    const { client } = await connectColumnHost({ details: {}, missions: [] });
    const markup = columnMarkupOf(client, {
      missionId: null,
      onExpand: () => {},
      onFold: () => {},
    });
    for (const expected of [
      'aria-label="Expand the errand"',
      'aria-label="Fold the errand"',
      'aria-label="Close the errand panel"',
    ]) {
      expect(markup).toContain(expected);
    }
    client.close();
  });

  it("draws Shrink in place of Expand and Fold while the column has all the room", async () => {
    const { client } = await connectColumnHost({ details: {}, missions: [] });
    const markup = columnMarkupOf(client, { missionId: null, onShrink: () => {} });
    expect(markup).toContain('aria-label="Shrink the errand"');
    expect(markup).toContain('aria-label="Close the errand panel"');
    expect(markup).not.toContain('aria-label="Expand the errand"');
    expect(markup).not.toContain('aria-label="Fold the errand"');
    client.close();
  });
});

describe("rendering the errand column's list", () => {
  const quest = questSummaryOf("quest-a", "top-quest-a");
  const world: ColumnWorld = {
    details: {
      [`${questId}|`]: detailOf(quest),
    },
    missions: [quest],
  };

  it("draws the quest's errands under their statuses, with only Close and no button that makes an errand", async () => {
    const withErrands: ColumnWorld = {
      details: {
        [`${questId}|`]: detailOf(quest, {
          threads: [
            threadSummaryOf("top-quest-a", null),
            threadSummaryOf("errand-one", "top-quest-a", {
              lastActivityAt: 4_000,
              shownState: "Waiting",
              title: "Errand one",
            }),
          ],
        }),
      },
      missions: [quest],
    };
    const { client } = await connectColumnHost(withErrands);
    await prime(client, [questRead]);
    const markup = columnMarkupOf(client, { missionId: questId });
    expect(markup).toContain('aria-label="Waiting, 1"');
    expect(markup).toContain("Errand one");
    expect(markup).toContain('aria-label="Close the errand panel"');
    expect(markup).not.toContain('aria-label="Expand the errand"');
    expect(markup).not.toContain('aria-label="Fold the errand"');
    expect(markup).not.toContain("New errand");
    client.close();
  });

  it("draws Expand and Fold beside Close when the host offers them", async () => {
    const { client } = await connectColumnHost(world);
    await prime(client, [questRead]);
    const markup = columnMarkupOf(client, { missionId: questId, onExpand: () => {}, onFold: () => {} });
    for (const expected of [
      'aria-label="Expand the errand"',
      'aria-label="Fold the errand"',
      'aria-label="Close the errand panel"',
    ]) {
      expect(markup).toContain(expected);
    }
    client.close();
  });

  it("asks the quest for an errand when it holds none", async () => {
    const { client } = await connectColumnHost(world);
    await prime(client, [questRead]);
    expect(columnMarkupOf(client, { missionId: questId })).toContain("No errand yet. Ask the quest to start one.");
    client.close();
  });
});

describe("rendering an open errand in the column", () => {
  const quest = questSummaryOf("quest-a", "top-quest-a");
  const errandId = ThreadId.make("errand-one");
  const errandRead: Request = { _tag: "ReadMission", missionId: questId, threadId: errandId };
  const world: ColumnWorld = {
    details: {
      [`${questId}|`]: detailOf(quest, {
        threads: [threadSummaryOf("top-quest-a", null), threadSummaryOf("errand-one", "top-quest-a")],
      }),
      [`${questId}|errand-one`]: detailOf(quest, {
        thread: threadViewOf("errand-one", { depth: 1, parentId: topThreadId, title: "Errand one" }),
        threads: [threadSummaryOf("top-quest-a", null), threadSummaryOf("errand-one", "top-quest-a")],
      }),
    },
    missions: [quest],
  };
  const requests: ReadonlyArray<Request> = [errandRead, { _tag: "ReadThreadAnchors", threadId: errandId }];

  it("draws the back arrow and the errand's tabs, with only Close without a fold or expand", async () => {
    const { client } = await connectColumnHost(world);
    await prime(client, requests);
    const markup = columnMarkupOf(client, { missionId: questId, threadId: errandId });
    expect(markup).toContain('aria-label="Back to the errand list"');
    expect(markup).toContain("Errand one");
    expect(markup).toContain(">Missives<");
    expect(markup).toContain(">Errand<");
    expect(markup).toContain(">Companions<");
    expect(markup).toContain('aria-label="Close the errand panel"');
    expect(markup).not.toContain('aria-label="Expand the errand"');
    expect(markup).not.toContain('aria-label="Fold the errand"');
    client.close();
  });

  it("draws Expand and Fold beside Close when the host offers them", async () => {
    const { client } = await connectColumnHost(world);
    await prime(client, requests);
    const markup = columnMarkupOf(client, {
      missionId: questId,
      onExpand: () => {},
      onFold: () => {},
      threadId: errandId,
    });
    for (const expected of [
      'aria-label="Expand the errand"',
      'aria-label="Fold the errand"',
      'aria-label="Close the errand panel"',
    ]) {
      expect(markup).toContain(expected);
    }
    client.close();
  });

  it("draws the refusal of a read of an errand that no longer exists", async () => {
    const goneWorld: ColumnWorld = {
      details: { [`${questId}|`]: detailOf(quest) },
      missions: [quest],
    };
    const { client } = await connectColumnHost(goneWorld);
    // The probe's own read fails, so the cache holds the refusal the pane draws.
    await prime(client, [errandRead]);
    const markup = columnMarkupOf(client, { missionId: questId, threadId: errandId });
    expect(markup).toContain("No such thread in this mission.");
    client.close();
  });
});
