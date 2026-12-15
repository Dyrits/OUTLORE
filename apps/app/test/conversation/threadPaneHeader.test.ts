import {
  type MissionDetail,
  MissionId,
  type MissionSummary,
  ThreadId,
  type ThreadSummary,
  type ThreadView,
  WorkspaceId,
} from "@outlore/contracts";
import type { OpenTransport } from "@outlore/controller";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Pressable, StyleSheet } from "react-native";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ThreadPaneHeader } from "../../src/conversation/threadPaneHeader";
import { ServiceClient } from "../../src/foundation/client";
import { ThemeProvider } from "../../src/foundation/theme";

const noop = () => {};
const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const noExchange = { owner: null, reply: null };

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

const detailOf = (title: string): MissionDetail => {
  const missionId = MissionId.make("quest-1");
  const topThreadId = ThreadId.make("thread-1");
  const mission: MissionSummary = {
    budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
    consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zeroTokens, turns: 1, unpricedTurns: 0 },
    harness: "claude",
    id: missionId,
    isEmpty: false,
    isTitleByUser: true,
    lastActivityAt: 1_000,
    lastExchange: noExchange,
    model: "default",
    prompt: null,
    ritual: null,
    runningCount: 0,
    state: "Resting",
    threadCount: 1,
    title,
    topThreadId,
    usage: zeroTokens,
    workspaceId: WorkspaceId.make("outpost-a"),
    workspaceName: "Outpost A",
  };
  const thread: ThreadView = {
    accountId: null,
    accountLabel: "",
    actions: { canOpenBeneath: false, canResume: false, canStop: false, isInTurn: false },
    blocker: null,
    depth: 0,
    effort: "default",
    failure: null,
    harness: "claude",
    id: topThreadId,
    model: "default",
    ownCopy: null,
    parentId: null,
    state: "Resting",
    title,
    turnHarness: null,
    turnModel: null,
    waitingCount: 0,
    workspace: null,
  };
  const summary: ThreadSummary = {
    depth: 0,
    harness: "claude",
    id: topThreadId,
    isAside: false,
    isEmpty: false,
    isOpenedByAgent: false,
    lastActivityAt: 1_000,
    lastExchange: noExchange,
    model: "default",
    openedAt: 1_000,
    parentId: null,
    shownState: "Resting",
    state: "Resting",
    title,
    waitingCount: 0,
  };
  return {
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
    thread,
    threads: [summary],
  };
};

const rowClassNameOf = (): string => {
  const getSheet = Reflect.get(StyleSheet, "getSheet");
  const sheet = typeof getSheet === "function" ? getSheet() : null;
  const css = typeof sheet?.textContent === "string" ? sheet.textContent : "";
  const match = css.match(/\.([A-Za-z0-9_-]+)\{[^}]*flex-direction:row(?:;|\})/);
  return match?.[1] ?? "";
};

describe("thread pane header title row", () => {
  it("places a leading back button on the left of the title in a horizontal row", () => {
    const markup = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(ThreadPaneHeader, {
          act: async () => {},
          canOpenDetails: false,
          canTakeTurns: true,
          client: fakeClient,
          detail: detailOf("Back icon quest"),
          ending: {
            cancel: noop,
            confirm: async () => {},
            error: null,
            isBusy: false,
            pending: null,
            run: async () => {},
            start: noop,
          },
          isInPane: true,
          leading: createElement(Pressable, {
            accessibilityLabel: "Back to the quest list",
            accessibilityRole: "button",
            onPress: noop,
          }),
          onOpenDetails: noop,
          onOpenMission: noop,
          onRitualRunError: noop,
          onSelect: noop,
        }),
      ),
    );

    const backIndex = markup.indexOf('aria-label="Back to the quest list"');
    const titleIndex = markup.indexOf("Back icon quest");
    expect(backIndex).toBeGreaterThan(-1);
    expect(titleIndex).toBeGreaterThan(backIndex);

    // The immediate container wrapping the leading back button must lay out its children as a row.
    const openingTagBeforeBack = markup.slice(0, backIndex).match(/<div[^>]*class="([^"]*)"[^>]*><[a-z]+[^>]*$/);
    const parentClasses = openingTagBeforeBack?.[1]?.split(" ") ?? [];
    expect(parentClasses.length).toBeGreaterThan(0);
    const rowClass = rowClassNameOf();
    expect(rowClass).not.toBe("");
    expect(parentClasses).toContain(rowClass);
  });
});
