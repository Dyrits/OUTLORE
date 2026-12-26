import type { ThreadId } from "@outlore/contracts";
import type { OpenTransport } from "@outlore/controller";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { selectedThreadOf } from "../../src/conversation/conversation";
import { ErrandEndingButtons } from "../../src/conversation/errandHeaderActions";
import { ServiceClient } from "../../src/foundation/client";
import { HostMenuContext, type HostMenuProps } from "../../src/foundation/hostContext";
import { PhoneInbox } from "../../src/shell/phoneInbox";
import { PhoneMore } from "../../src/shell/phoneMore";
import { PhoneOutposts } from "../../src/shell/phoneOutposts";
import { PhoneQuests } from "../../src/shell/phoneQuests";
import { inboxTabLabelOf, PhoneTabBar } from "../../src/shell/phoneTabBar";
import { nestedButtonCountOf } from "../fixtures/renderedButtons";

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

const errandId = "errand" as ThreadId;
const noop = () => {};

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

describe("rendering the phone's tabs", () => {
  const draw = (tab: Parameters<typeof PhoneTabBar>[0]["tab"]) =>
    renderToStaticMarkup(createElement(PhoneTabBar, { client: fakeClient, onSelect: noop, tab }));

  it("draws four named tabs and marks the lit one alone as selected", () => {
    const markup = draw("quests");
    for (const name of ["Inbox", "Outposts", "Quests", "More"]) expect(markup).toContain(`aria-label="${name}"`);
    expect(markup.match(/role="tab"/g)).toHaveLength(4);
    expect(markup.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(markup).toMatch(/aria-label="Quests"[^>]*aria-selected="true"|aria-selected="true"[^>]*aria-label="Quests"/);
  });

  it("says how many items wait on the Inbox tab", () => {
    expect(inboxTabLabelOf(0)).toBe("Inbox");
    expect(inboxTabLabelOf(3)).toBe("Inbox, 3 waiting");
  });
});

describe("rendering the tabs' first screens", () => {
  it("heads the Inbox with its search and its three filters", () => {
    const markup = renderToStaticMarkup(
      createElement(PhoneInbox, {
        client: fakeClient,
        memory: { current: "all" },
        onOpenChannel: noop,
        onOpenMission: noop,
        onOpenThread: noop,
      }),
    );
    for (const text of ['aria-label="Search"', "Needs you", "Unread", "on This computer"])
      expect(markup).toContain(text);
  });

  it("heads the Outposts with New Outpost and the Realm to switch", () => {
    const markup = renderToStaticMarkup(createElement(PhoneOutposts, { client: fakeClient, onOpenChannel: noop }));
    expect(markup).toContain('aria-label="New Outpost"');
    expect(markup).toContain('aria-label="Iskios, on This computer. Switch Realm"');
  });

  it("heads the Quests with New quest, the search and the grouping", () => {
    const markup = renderToStaticMarkup(
      createElement(PhoneQuests, {
        client: fakeClient,
        memory: { current: { grouping: "status", search: "" } },
        onOpen: noop,
      }),
    );
    for (const text of ['aria-label="New quest"', 'aria-label="Search quests"', "By status", "By Outpost"])
      expect(markup).toContain(text);
  });

  it("holds under More the pages with no tab, this computer and the Workshop", () => {
    const more = createElement(PhoneMore, { onOpen: noop, onOpenComputer: noop });
    const markup = renderToStaticMarkup(more);
    for (const text of ["Lore", "Reserves", "Archive", "This computer", "Workshop"]) expect(markup).toContain(text);
    expect(markup).not.toContain("Pair another computer");
    expect(nestedButtonCountOf(markup)).toBe(0);
    const pairing = renderToStaticMarkup(
      createElement(HostMenuContext.Provider, { value: { onAdd: noop } as unknown as HostMenuProps }, more),
    );
    expect(pairing).toContain("Pair another computer");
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
