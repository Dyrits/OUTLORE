import type { MissionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import type { OpenTransport } from "@outlore/controller";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { selectedThreadOf } from "../../src/conversation/conversation";
import { ErrandEndingButtons } from "../../src/conversation/errandHeaderActions";
import { ServiceClient } from "../../src/foundation/client";
import { chronicleLabelOf, PhoneBar } from "../../src/shell/phoneBar";
import type { PhoneChoice } from "../../src/shell/phoneChoices";
import { PhoneChooser } from "../../src/shell/phoneChooser";
import { PhoneOutpostRow } from "../../src/shell/phoneOutpostRow";
import { emptySelection } from "../../src/shell/phoneSelection";
import { SideMenu } from "../../src/shell/sideMenu";

// The screens are drawn with react-native, which loads only on a device or in a browser; react-native-web renders the
// same tree to static markup, and the drawn shapes of the icons are nothing this test reads.
vi.mock("react-native", async () => await import("react-native-web"));
vi.mock("react-native-svg", () => ({
  Circle: () => null,
  default: () => null,
  G: () => null,
  Line: () => null,
  Path: () => null,
  Polyline: () => null,
  Rect: () => null,
}));

const questId = "quest" as MissionId;
const errandId = "errand" as ThreadId;
const noop = () => {};
const creation = { name: "New outpost", note: "Name a folder or a repository" };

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

describe("rendering the phone's bar", () => {
  const hiddenSlots = (markup: string) => markup.match(/opacity:0;transform:scale\(0\.5\);width:0px/g)?.length ?? 0;

  it("draws the four tabs, with Quests and Errands still folded away while nothing is chosen", () => {
    const markup = renderToStaticMarkup(
      createElement(PhoneBar, {
        client: fakeClient,
        onChronicle: noop,
        onHold: noop,
        onTap: noop,
        selection: emptySelection,
        tab: "outposts",
      }),
    );
    for (const name of ["Chronicle", "Outposts", "Quests", "Errands"]) expect(markup).toContain(`aria-label="${name}"`);
    expect(hiddenSlots(markup)).toBe(2);
  });

  it("opens Quests once an outpost is chosen, and Errands once a quest is", () => {
    const outpost = { id: "outpost", name: "Outpost" };
    const draw = (selection: Parameters<typeof PhoneBar>[0]["selection"]) =>
      renderToStaticMarkup(
        createElement(PhoneBar, {
          client: fakeClient,
          onChronicle: noop,
          onHold: noop,
          onTap: noop,
          selection,
          tab: "outposts",
        }),
      );
    expect(hiddenSlots(draw({ errand: null, outpost, quest: null }))).toBe(1);
    expect(hiddenSlots(draw({ errand: null, outpost, quest: questId }))).toBe(0);
  });

  it("draws with an outpost, a quest and an errand chosen", () => {
    const selection = {
      errand: errandId,
      outpost: { id: "outpost", name: "Outpost" },
      quest: questId,
    };
    const markup = renderToStaticMarkup(
      createElement(PhoneBar, {
        client: fakeClient,
        onChronicle: noop,
        onHold: noop,
        onTap: noop,
        selection,
        tab: "errands",
      }),
    );
    expect(hiddenSlots(markup)).toBe(0);
  });

  it("includes the unread count in the Chronicle tab's accessibility label", () => {
    expect(chronicleLabelOf(0)).toBe("Chronicle");
    expect(chronicleLabelOf(3)).toBe("Chronicle, 3 unread");
  });
});

describe("normalizing quest thread selection and errand header order", () => {
  it("normalizes a quest's topThreadId to null so returning from an errand lights Quests", () => {
    const topId = "top" as ThreadId;
    expect(selectedThreadOf(topId, topId)).toBeNull();
    expect(selectedThreadOf(errandId, topId)).toBe(errandId);
    expect(selectedThreadOf(null, topId)).toBeNull();
  });

  it("draws Done before Archive in errand header actions", () => {
    const markup = renderToStaticMarkup(
      createElement(ErrandEndingButtons, {
        act: noop,
        client: fakeClient,
        state: "Resting",
        threadId: errandId,
      }),
    );
    const doneIndex = markup.indexOf("Mark as done");
    const archiveIndex = markup.indexOf("Archive errand");
    expect(doneIndex).toBeGreaterThan(-1);
    expect(archiveIndex).toBeGreaterThan(doneIndex);
  });
});

describe("rendering the phone's sheet", () => {
  const choices: ReadonlyArray<PhoneChoice> = [
    {
      choice: { kind: "outpost", outpost: { id: "one", name: "One" } },
      isSelected: true,
      key: "one",
      name: "One",
      note: "2 quests",
      state: null,
    },
    {
      choice: { kind: "outpost", outpost: { id: null, name: "Borderlands" } },
      isSelected: false,
      key: "borderlands",
      name: "Borderlands",
      note: "Quests with no outpost · 1 quest",
      state: null,
    },
  ];

  it("lists what can be chosen under its title, and marks the one chosen", () => {
    const markup = renderToStaticMarkup(
      createElement(PhoneChooser, {
        choices,
        creation,
        failure: null,
        onChoose: noop,
        onClose: noop,
        onCreate: noop,
        title: "Choose an outpost",
      }),
    );
    expect(markup).toMatch(
      /<div[^>]*(aria-label="Choose an outpost"[^>]*role="dialog"|role="dialog"[^>]*aria-label="Choose an outpost")/,
    );
    expect(markup).toContain("New outpost");
    expect(markup).toContain("2 quests");
    expect(markup).toContain("Borderlands");
    expect(markup.match(/✓/g)).toHaveLength(1);
  });

  it("says so when there is nothing to choose", () => {
    const markup = renderToStaticMarkup(
      createElement(PhoneChooser, {
        choices: [],
        creation,
        failure: null,
        onChoose: noop,
        onClose: noop,
        onCreate: noop,
        title: "Choose a quest in One",
      }),
    );
    expect(markup).toContain("Nothing here yet.");
  });
});

describe("rendering the side menu", () => {
  const menuOf = (isOpen: boolean) =>
    renderToStaticMarkup(
      createElement(SideMenu, {
        client: fakeClient,
        isOpen,
        onClose: noop,
        onOpen: noop,
        onOpenChannel: noop,
        onOpenMission: noop,
        onOpenQuickOpen: noop,
        onOpenThread: noop,
      }),
    );

  it("holds the Realm's header and search, its Outposts, the places and the Workshop, and no host list", () => {
    const markup = menuOf(true);
    for (const text of [
      "Iskios",
      "This computer",
      "Search",
      "Outposts",
      "Borderlands",
      "The Keep",
      "Lore",
      "Archive",
      "Reserves",
      "Settings",
      "Workshop",
    ])
      expect(markup).toContain(text);
    // Hosts are managed in the Workshop, so the menu no longer lists them or offers to add one.
    expect(markup).not.toContain("Hosts");
    expect(markup).not.toContain("Add a host");
    // The menu body scrolls so bottom rows stay reachable on short viewports or with many outposts.
    expect(markup).toContain("overflowY");
  });

  it("draws nothing while it is shut", () => {
    expect(menuOf(false)).toBe("");
  });
});

describe("rendering an Outpost row of the side menu", () => {
  const rowOf = (pinnedAt: number | null) =>
    renderToStaticMarkup(
      createElement(PhoneOutpostRow, {
        note: "2 quests",
        onOpen: noop,
        onTogglePin: noop,
        outpost: { id: "outpost-1" as WorkspaceId, name: "Atlas", pinnedAt },
      }),
    );

  it("offers to pin an Outpost that is not pinned", () => {
    const markup = rowOf(null);
    expect(markup).toContain("Atlas. 2 quests");
    expect(markup).toContain('aria-label="Pin Atlas"');
    expect(markup).not.toContain("Pinned");
  });

  it("marks a pinned Outpost and offers to unpin it", () => {
    const markup = rowOf(5);
    expect(markup).toContain("Atlas · Pinned");
    expect(markup).toContain('aria-label="Unpin Atlas"');
  });
});
