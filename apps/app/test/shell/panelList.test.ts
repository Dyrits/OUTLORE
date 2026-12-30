import type { MissionState } from "@outlore/contracts";
import { createElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Pressable, Text, View } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeProvider } from "../../src/foundation/theme";
import { createMemoryCardStorage } from "../../src/realms/realmCards";
import { newsOf, PanelList, type PanelListProps, type PanelRow } from "../../src/shell/panelList";
import {
  chooseStatusChoices,
  createStatusChoicesStore,
  defaultStatusChoices,
  statusChoicesOf,
  statusChoicesStorageKey,
  toggledStatusesOf,
} from "../../src/shell/panelList/statusChoices";
import { panelEmptinessOf, type StatusView, statusGroupsOf, statusOrder } from "../../src/shell/panelList/statusGroups";
import { buttonOf, mount, shows } from "../fixtures/mountedScreen";
import { press } from "../fixtures/standInPage";

const urgencyOrder: ReadonlyArray<MissionState> = [
  "Failed",
  "Attention",
  "Resting",
  "Underway",
  "Waiting",
  "Stopped",
  "Fresh",
  "Fulfilled",
  "Archived",
];

const rowOf = (id: string, status: MissionState, at: number, title = id): PanelRow => ({
  at,
  id,
  news: null,
  status,
  title,
});

const viewOf = (overrides: Partial<StatusView> = {}): StatusView => ({
  foldedStatuses: defaultStatusChoices.folded,
  search: "",
  shownStatuses: defaultStatusChoices.shown,
  ...overrides,
});

describe("grouping the rows of a panel list", () => {
  it("orders the groups by urgency whatever order the rows come in", () => {
    const rows = [...urgencyOrder].reverse().map((status, index) => rowOf(status, status, index));
    const groups = statusGroupsOf(rows, viewOf({ shownStatuses: statusOrder }));
    expect(groups.map((group) => group.status)).toEqual(urgencyOrder);
  });

  it("puts the latest row first inside a group", () => {
    const rows = [rowOf("older", "Resting", 1), rowOf("newest", "Resting", 3), rowOf("middle", "Resting", 2)];
    const [group] = statusGroupsOf(rows, viewOf());
    expect(group?.rows.map((row) => row.id)).toEqual(["newest", "middle", "older"]);
    expect(rows.map((row) => row.id)).toEqual(["older", "newest", "middle"]);
  });

  it("leaves empty groups out", () => {
    const groups = statusGroupsOf([rowOf("only", "Waiting", 1)], viewOf());
    expect(groups.map((group) => group.status)).toEqual(["Waiting"]);
  });

  it("shows every status but Archived and folds Fulfilled by default", () => {
    const rows = [rowOf("done", "Fulfilled", 1), rowOf("gone", "Archived", 2), rowOf("calm", "Resting", 3)];
    const groups = statusGroupsOf(rows, viewOf());
    expect(groups.map((group) => [group.status, group.isFolded])).toEqual([
      ["Resting", false],
      ["Fulfilled", true],
    ]);
  });

  it("leaves hidden statuses out and keeps the rows of a folded group for its count", () => {
    const rows = [rowOf("broken", "Failed", 1), rowOf("calm", "Resting", 2), rowOf("rested", "Resting", 3)];
    const groups = statusGroupsOf(rows, viewOf({ foldedStatuses: ["Resting"], shownStatuses: ["Resting"] }));
    expect(groups).toHaveLength(1);
    expect(groups[0]?.isFolded).toBe(true);
    expect(groups[0]?.rows).toHaveLength(2);
  });

  it("matches the search against titles with the case ignored", () => {
    const rows = [rowOf("one", "Resting", 1, "Release Notes"), rowOf("two", "Resting", 2, "Search index")];
    const [group] = statusGroupsOf(rows, viewOf({ search: "  RELEASE " }));
    expect(group?.rows.map((row) => row.id)).toEqual(["one"]);
  });

  it("unfolds a folded group while searching", () => {
    const rows = [rowOf("done", "Fulfilled", 1, "Shipped")];
    expect(statusGroupsOf(rows, viewOf({ search: "ship" }))[0]?.isFolded).toBe(false);
    expect(statusGroupsOf(rows, viewOf())[0]?.isFolded).toBe(true);
  });

  it("keeps hidden statuses hidden while searching", () => {
    expect(statusGroupsOf([rowOf("gone", "Archived", 1, "Old")], viewOf({ search: "old" }))).toEqual([]);
  });
});

describe("naming why a panel list is empty", () => {
  const rows = [rowOf("calm", "Resting", 1, "Calm")];

  it("says there is no row when none is given, even while searching", () => {
    expect(panelEmptinessOf([], viewOf({ search: "calm" }))).toBe("no-rows");
  });

  it("says every status is hidden when no row has a shown status", () => {
    expect(panelEmptinessOf(rows, viewOf({ shownStatuses: ["Failed"] }))).toBe("all-hidden");
  });

  it("says nothing matches when the search leaves no shown row", () => {
    expect(panelEmptinessOf(rows, viewOf({ search: "storm" }))).toBe("no-match");
  });

  it("gives no reason while a group shows, folded or not", () => {
    expect(panelEmptinessOf(rows, viewOf({ foldedStatuses: ["Resting"] }))).toBeNull();
  });
});

describe("cutting the latest news", () => {
  it("takes the first line that says something, with its spaces collapsed", () => {
    expect(newsOf("\n  Built   the list.  \r\nThen tested it.")).toBe("Built the list.");
  });

  it("cuts a long line to 90 characters", () => {
    const news = newsOf("a".repeat(120));
    expect(news).toBe(`${"a".repeat(89)}…`);
    expect(newsOf(news)).toBe(news);
    expect(newsOf("b".repeat(90))).toBe("b".repeat(90));
  });

  it("gives none for a missing or blank text", () => {
    expect(newsOf(null)).toBeNull();
    expect(newsOf("  \n ")).toBeNull();
  });
});

describe("keeping the choices of a panel list", () => {
  it("adds a status that is missing and takes out one that is there", () => {
    expect(toggledStatusesOf(["Failed"], "Resting")).toEqual(["Failed", "Resting"]);
    expect(toggledStatusesOf(["Failed", "Resting"], "Failed")).toEqual(["Resting"]);
  });

  it("starts with every status shown but Archived and with Fulfilled folded", () => {
    const store = createStatusChoicesStore(createMemoryCardStorage());
    for (const listName of ["sidebar", "quests", "errands"] as const) {
      expect(store.read(listName).shown).toEqual(urgencyOrder.filter((status) => status !== "Archived"));
      expect(store.read(listName).folded).toEqual(["Fulfilled"]);
    }
  });

  it("keeps each list's choices apart under one key and reads them back", () => {
    const storage = createMemoryCardStorage();
    const store = createStatusChoicesStore(storage);
    store.choose("quests", { folded: [], shown: ["Failed", "Archived"] });
    store.choose("errands", { folded: ["Resting"], shown: [] });
    expect(statusChoicesStorageKey).toBe("outlore:panel-list-1");
    expect(storage.getItem(statusChoicesStorageKey)).not.toBeNull();
    const reopened = createStatusChoicesStore(storage);
    expect(reopened.read("quests")).toEqual({ folded: [], shown: ["Failed", "Archived"] });
    expect(reopened.read("errands")).toEqual({ folded: ["Resting"], shown: [] });
    expect(reopened.read("sidebar")).toEqual(defaultStatusChoices);
  });

  it("falls back to the defaults for what it cannot read", () => {
    for (const stored of ["not json", "null", "7", '{"quests":null}', '{"quests":{"shown":"Failed"}}']) {
      expect(statusChoicesOf(stored, "quests")).toEqual(defaultStatusChoices);
    }
    expect(statusChoicesOf('{"quests":{"shown":["Failed","Unknown"]}}', "quests")).toEqual({
      folded: ["Fulfilled"],
      shown: ["Failed"],
    });
  });

  it("tells its followers of a choice until they leave", () => {
    const store = createStatusChoicesStore(createMemoryCardStorage());
    let heard = 0;
    const leave = store.subscribe(() => {
      heard += 1;
    });
    store.choose("sidebar", { folded: [], shown: [] });
    leave();
    store.choose("sidebar", defaultStatusChoices);
    expect(heard).toBe(1);
  });
});

describe("rendering a panel list", () => {
  afterEach(() => chooseStatusChoices("quests", defaultStatusChoices));

  const now = Date.now();
  const rows: ReadonlyArray<PanelRow> = [
    { ...rowOf("calm", "Resting", now - 5 * 60_000, "Calm quest"), context: "Parent quest", news: "Waiting on you." },
    rowOf("other", "Resting", now - 2 * 60 * 60_000, "Other quest"),
    rowOf("done", "Fulfilled", now, "Finished quest"),
    rowOf("gone", "Archived", now, "Shelved quest"),
  ];
  const render = (overrides: Partial<PanelListProps> = {}) =>
    renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(PanelList, {
          emptyText: "No quests yet.",
          listName: "quests",
          onOpen: () => {},
          rows,
          selectedId: "calm",
          ...overrides,
        }),
      ),
    );

  it("draws headings with counts above rows with their title, news and age", () => {
    const markup = render({ header: createElement("span", null, "HeaderSlot") });
    for (const expected of [
      "HeaderSlot",
      'aria-label="Search this list"',
      'aria-label="Filter statuses"',
      'aria-label="Resting, 2"',
      'aria-label="Fulfilled, 1"',
      'aria-label="Calm quest, Parent quest, Waiting on you., 5 minutes ago"',
      "2 hours ago",
    ]) {
      expect(markup).toContain(expected);
    }
    expect(markup).not.toContain("Shelved quest");
    expect(markup.split('aria-current="true"')).toHaveLength(2);
    expect(markup).not.toContain("aria-selected");
  });

  it("marks each heading as open or folded and draws no row of a folded group", () => {
    const markup = render();
    expect(markup).toMatch(/<button[^>]*aria-expanded="true"[^>]*aria-label="Resting, 2"/);
    expect(markup).toMatch(/<button[^>]*aria-expanded="false"[^>]*aria-label="Fulfilled, 1"/);
    expect(markup).not.toContain("Finished quest");
  });

  it("draws no status dot on its rows", () => {
    const markup = render({ rows: [rowOf("calm", "Resting", now, "Calm quest")] });
    const label = markup.indexOf('aria-label="Calm quest');
    const row = markup.slice(
      markup.lastIndexOf("<button", label),
      markup.indexOf("</button>", label) + "</button>".length,
    );
    // The row's whole element structure: a button holding only the title-and-age line. A status dot would be one more
    // element — a view, a drawing or a pill — and so would fail this match; styles are class names, so only the
    // structure can say it. The repo's test setup renders static markup and cannot press, so the search field, the
    // filter and the Clear button are covered by the pure rules their presses call (statusGroupsOf and its neighbours).
    expect(row).toMatch(
      /^<button[^>]*><div[^>]*><div dir="auto"[^>]*>Calm quest<\/div><div dir="auto"[^>]*>[^<]*<\/div><\/div><\/button>$/,
    );
    expect(row).not.toContain('aria-label="Resting"');
  });

  it("says the caller's words when it is given no row", () => {
    expect(render({ rows: [] })).toContain("No quests yet.");
  });

  it("offers the filter when the status of every row is hidden", () => {
    chooseStatusChoices("quests", { folded: [], shown: ["Failed"] });
    const markup = render();
    expect(markup).toContain("Every status here is hidden.");
    expect(markup).toContain("Open the filter");
    expect(markup).not.toContain("No quests yet.");
  });
});

/** What stands around a row and keeps something of its own, as a menu's dialog does. */
function Asking({ children }: { children: React.ReactNode }) {
  const [isAsking, setIsAsking] = useState(false);
  const ask = createElement(
    Pressable,
    { accessibilityLabel: "Ask", accessibilityRole: "button", onPress: () => setIsAsking(true) },
    createElement(Text, null, isAsking ? "Asking" : "Quiet"),
  );
  return createElement(View, null, ask, children);
}

describe("a row that moves to another status", () => {
  it("keeps what was around it", async () => {
    const listOf = (status: MissionState) =>
      createElement(PanelList, {
        emptyText: "Nothing.",
        listName: "sidebar",
        onOpen: () => {},
        rows: [rowOf("apple", status, 1), rowOf("pear", "Attention", 2)],
        selectedId: null,
        wrapRow: (id, row) => (id === "apple" ? createElement(Asking, null, row) : row),
      });
    const page = await mount(listOf("Underway"));
    press(buttonOf(page, "Ask"));
    expect(shows(page, "Asking")).toBe(true);
    await page.render(createElement(ThemeProvider, null, listOf("Resting")));
    expect(shows(page, "Asking")).toBe(true);
  });
});
