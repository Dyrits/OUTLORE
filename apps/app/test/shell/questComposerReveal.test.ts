import { act, createElement } from "react";
import { Dimensions } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import {
  type CommentsApi,
  focusThreadComposerOnceDrawn,
  registerComposerFocus,
} from "../../src/conversation/useComments";
import { SidebarShown } from "../../src/foundation/shellContext";
import { useQuestComposerReveal } from "../../src/shell/columns/useQuestComposerReveal";
import {
  createMemoryViewStorage,
  defaultOutpostView,
  type OutpostView,
  rememberErrandPanelOpen,
  saveOutpostView,
} from "../../src/shell/outpostViews";
import {
  calm,
  connectHost,
  errandOne,
  hostElementOf,
  prime,
  requestsOf,
  wideWindow,
} from "../fixtures/columnHostFixtures";
import { flush } from "../fixtures/fakeRealmHost";
import { contextValueAround, createStandInPage, press, type StandInPage } from "../fixtures/standInPage";

// A comment on a read-only errand goes to the quest's message box (realm-workspaces, task 38), which must be in sight to
// take the focus.

const settle = () =>
  act(async () => {
    await flush();
  });

/** One mounted host on the quest and its errand, on the columns the device was left with. */
const mountHost = async (view: OutpostView) => {
  Dimensions.set({ window: wideWindow });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: createMemoryViewStorage() });
  saveOutpostView({ hostKey: "local", outpostId: "outpost-a", realmId: "iskios" }, view);
  rememberErrandPanelOpen(true);
  const { client } = await connectHost();
  await prime(client, requestsOf(calm));
  const page = createStandInPage();
  const host = hostElementOf(client, { missionId: calm.id, openThread: errandOne.id });
  // The wide window, where an errand is read-only and its comments go to the quest.
  page.render(createElement(SidebarShown.Provider, { value: true }, host));
  await settle();
  return { client, page };
};

/** The button of this name, as a screen reader reads it. */
const buttonOf = (page: StandInPage, label: string) => {
  const [button] = page.select((element) => element.getAttribute("aria-label") === label);
  if (button === undefined) throw new Error(`No button named ${label}.`);
  return button;
};

/** Comments on a message of the errand, as its Comment button does. */
const commentFromErrand = async (page: StandInPage) => {
  const [inErrand] = page.byId("column-errand")?.elements().slice(-1) ?? [];
  const comments =
    inErrand === undefined ? null : contextValueAround<CommentsApi>(inErrand, (value) => "countOf" in value);
  if (comments === null) throw new Error("The errand offers no comments.");
  act(() => comments.add({ about: "agent", isSelection: false, messageId: "m-1", note: "Check", quote: "Done" }));
  await settle();
};

/** What the focus rests on: the quest column's message box, or something else. */
const isQuestBoxFocused = (page: StandInPage) => {
  const focused = page.focused();
  return focused.tagName === "TEXTAREA" && page.byId("column-quest")?.contains(focused) === true && !focused.isHidden;
};

describe("commenting from an errand while the quest column is out of sight", () => {
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

  afterEach(() => {
    if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
    else Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  });

  it.each(["Expand the errand", "Fold the quest"])(
    "brings the quest back after %s and focuses its box",
    async (gesture) => {
      const { client, page } = await mountHost({ ...defaultOutpostView, questId: "calm" });
      press(buttonOf(page, gesture));
      // The quest's box is out of sight now.
      expect(page.byId("column-quest")?.isHidden).toBe(true);
      await commentFromErrand(page);
      expect(isQuestBoxFocused(page)).toBe(true);
      page.unmount();
      client.close();
    },
  );

  it("draws a quest left folded, never mounted, and focuses its box", async () => {
    const { client, page } = await mountHost({ ...defaultOutpostView, foldedColumns: ["quest"], questId: "calm" });
    expect(page.byId("column-quest")).toBeNull();
    await commentFromErrand(page);
    expect(isQuestBoxFocused(page)).toBe(true);
    page.unmount();
    client.close();
  });
});

function RevealHarness({
  onReveal,
  questThreadId,
}: {
  onReveal: (reveal: (threadId: string) => void) => void;
  questThreadId: string;
}) {
  onReveal(
    useQuestComposerReveal({
      isQuestShown: true,
      questThreadId: questThreadId as never,
      setColumns: () => {},
    }),
  );
  return null;
}

describe("deferred composer focus while the quest column is loading", () => {
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");

  afterEach(() => {
    if (originalDocument === undefined) Reflect.deleteProperty(globalThis, "document");
    else Object.defineProperty(globalThis, "document", originalDocument);
  });

  it("keeps deferred focus when another comment arrives while the shown quest composer is still loading", () => {
    let reveal: ((threadId: string) => void) | null = null;
    const page = createStandInPage();
    page.render(
      createElement(RevealHarness, {
        onReveal: (next) => {
          reveal = next;
        },
        questThreadId: "quest-loading",
      }),
    );
    focusThreadComposerOnceDrawn("quest-loading");
    // A second comment arrives while the quest column is already shown and still loading its composer.
    act(() => reveal?.("quest-loading"));
    let focused = 0;
    const unregister = registerComposerFocus("quest-loading", () => {
      focused += 1;
    });
    try {
      expect(focused).toBe(1);
    } finally {
      unregister();
      page.unmount();
    }
  });

  it("cancels deferred focus when the user focuses another control before the composer registers", () => {
    const listeners = new Set<() => void>();
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        addEventListener: (type: string, listener: () => void) => {
          if (type === "focusin") listeners.add(listener);
        },
        removeEventListener: (type: string, listener: () => void) => {
          if (type === "focusin") listeners.delete(listener);
        },
      },
    });
    focusThreadComposerOnceDrawn("quest-slow");
    for (const listener of [...listeners]) listener();
    let focused = 0;
    const unregister = registerComposerFocus("quest-slow", () => {
      focused += 1;
    });
    try {
      expect(focused).toBe(0);
      expect(listeners.size).toBe(0);
    } finally {
      unregister();
    }
  });
});
