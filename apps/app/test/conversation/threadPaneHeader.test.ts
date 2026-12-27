import { type MissionDetail, MissionId, ThreadId, type ThreadSummary, type ThreadView } from "@outlore/contracts";
import type { OpenTransport } from "@outlore/controller";
import { act, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Pressable, StyleSheet } from "react-native";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ThreadPaneHeader } from "../../src/conversation/threadPaneHeader";
import { ServiceClient } from "../../src/foundation/client";
import { ThemeProvider } from "../../src/foundation/theme";
import { StateBadge } from "../../src/ui/controls";
import { missionSummaryOf } from "../fixtures/missionSummary";
import { mount, shows } from "../fixtures/mountedScreen";

// The separator is a bare line with nothing to find it by, so it is drawn here as a mark of its own.
vi.mock("../../src/ui/questHeaderButtons", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  HeaderSeparator: () => createElement("hr"),
}));

const noop = () => {};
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
  const mission = missionSummaryOf(missionId, "outpost-a", { title, topThreadId });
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

const headerProps = (title: string) => ({
  act: async () => {},
  canOpenDetails: false,
  canTakeTurns: true,
  client: fakeClient,
  detail: detailOf(title),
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
  onOpenDetails: noop,
  onOpenMission: noop,
  onResume: noop,
  onRitualRunError: noop,
  onSelect: noop,
});

const rowClassNameOf = (): string => {
  const getSheet = Reflect.get(StyleSheet, "getSheet");
  const sheet = typeof getSheet === "function" ? getSheet() : null;
  const css = typeof sheet?.textContent === "string" ? sheet.textContent : "";
  const match = css.match(/\.([A-Za-z0-9_-]+)\{[^}]*flex-direction:row(?:;|\})/);
  return match?.[1] ?? "";
};

describe("drawing the thread pane header's title row", () => {
  it("places a leading back button on the left of the title in a horizontal row", () => {
    const markup = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(ThreadPaneHeader, {
          ...headerProps("Back icon quest"),
          leading: createElement(Pressable, {
            accessibilityLabel: "Back to the quest list",
            accessibilityRole: "button",
            onPress: noop,
          }),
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

  it("names the quest's state after its title, keeps Done in words and leaves the rest to the menu", () => {
    const markup = renderToStaticMarkup(
      createElement(ThemeProvider, null, createElement(ThreadPaneHeader, headerProps("Fix rounding"))),
    );
    // The badge whole, its mark with its word.
    const badge = renderToStaticMarkup(
      createElement(ThemeProvider, null, createElement(StateBadge, { state: "Resting" })),
    );

    expect(markup).toContain(badge);
    expect(markup.indexOf(badge)).toBeGreaterThan(markup.indexOf(">Fix rounding<"));
    expect(markup).toContain(">Done<");
    expect(Array.from(markup.matchAll(/<button aria-label="([^"]*)"/g), (match) => match[1])).toEqual([
      "Mark as done",
      "Quest options",
    ]);
  });

  it("divides the column's buttons from the thread's actions only when it has some", () => {
    const chrome = createElement(Pressable, { accessibilityLabel: "Close the panel", accessibilityRole: "button" });
    const markupOf = (detail: MissionDetail) =>
      renderToStaticMarkup(
        createElement(
          ThemeProvider,
          null,
          createElement(ThreadPaneHeader, { ...headerProps("Fix rounding"), chrome, detail }),
        ),
      );
    const quest = detailOf("Fix rounding");
    const parentId = ThreadId.make("parent");
    const archivedErrand: MissionDetail = {
      ...quest,
      thread: { ...quest.thread, parentId },
      threads: quest.threads.map((each) => ({ ...each, isArchived: true, parentId })),
    };

    expect(markupOf(quest)).toContain("<hr/>");
    expect(markupOf(archivedErrand)).not.toContain("<hr/>");
    expect(markupOf(archivedErrand)).toContain('aria-label="Close the panel"');
  });

  it("keeps the drawing of a Ritual and an errand before its title, and none before a quest's", () => {
    const quest = detailOf("Nightly audit");
    const markupOf = (detail: MissionDetail) =>
      renderToStaticMarkup(
        createElement(
          ThemeProvider,
          null,
          createElement(ThreadPaneHeader, { ...headerProps("Nightly audit"), detail }),
        ),
      );
    const ritual = { ...quest, mission: { ...quest.mission, ritual: {} as never } };
    const errand = { ...quest, thread: { ...quest.thread, parentId: ThreadId.make("parent") } };

    expect(markupOf(quest)).not.toContain('aria-label="quest');
    expect(markupOf(ritual)).toContain('aria-label="ritual');
    expect(markupOf(errand)).toContain('aria-label="errand');
  });
});

describe("the header of a narrow column", () => {
  it("leaves the state and Done their marks, so the title keeps the room", async () => {
    const page = await mount(createElement(ThreadPaneHeader, headerProps("Fix rounding")));
    // react-native-web keeps the onLayout handler on the element it would measure.
    const measured = (width: number) => {
      const [header] = page.select((element) => "__reactLayoutHandler" in element);
      const layout = Reflect.get(header ?? {}, "__reactLayoutHandler") as (event: object) => void;
      act(() => layout({ nativeEvent: { layout: { width } } }));
    };
    const stateMarkLabelled = () => page.select((element) => element.getAttribute("aria-label") === "Resting").length;
    expect([shows(page, "Done"), shows(page, "Resting"), stateMarkLabelled()]).toEqual([true, true, 0]);

    measured(370);
    expect([shows(page, "Done"), shows(page, "Resting"), stateMarkLabelled()]).toEqual([false, false, 1]);
    expect(page.select((element) => element.getAttribute("aria-label") === "Mark as done")).toHaveLength(1);

    measured(620);
    expect([shows(page, "Done"), shows(page, "Resting")]).toEqual([true, true]);
  });
});
