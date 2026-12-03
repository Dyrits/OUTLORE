import { ThreadId } from "@outlore/contracts";
import { act, createElement, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import { loadArrangement, paneIdsOf, usePaneTree } from "../../src/shell/arrangement";
import { type ArrangementStorage, createMemoryArrangementStorage } from "../../src/shell/arrangement/arrangementStore";
import { channelId, starterId } from "../../src/shell/arrangement/paneIds";
import { usePaneCommands } from "../../src/shell/usePaneCommands";
import { usePaneOpening } from "../../src/shell/usePaneOpening";
import { usePaneRequests } from "../../src/shell/usePaneRequests";
import type { PaneActions } from "../../src/shell/useStableActions";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
});

const bounds = { height: 700, width: 4000 };
const auxiliaryPaneIds = [channelId];
const transientPaneIds = [starterId];

// The pane requests below never reach the host: a pin is the only command that would.
const client: ServiceClient = Object.create(null);

type Window = {
  /** The errands the quest's thread list names, or null while it has not arrived. */
  readonly errands: ReadonlyArray<string> | null;
  readonly openCount: number;
  readonly openThread: string | null;
  readonly questId: string;
  readonly splitThread: string | null;
};

type Panes = {
  readonly actions: PaneActions;
  readonly notices: ReadonlyArray<string>;
  readonly shown: ReadonlyArray<string>;
};

// The pane host's hooks wired as the host wires them, drawing nothing, with the window's open thread kept here.
function HostProbe({
  onPanes,
  storage,
  window,
}: {
  onPanes: (panes: Panes) => void;
  storage: ArrangementStorage;
  window: Window;
}) {
  const top = `${window.questId}-top`;
  const [selected, setSelected] = useState<{ from: Window; thread: string | null } | null>(null);
  const openThread = selected !== null && selected.from === window ? selected.thread : window.openThread;
  const [notices] = useState<string[]>(() => []);
  const allowed = [channelId, starterId, top, ...(window.errands ?? [])];
  const tree = usePaneTree({
    auxiliaryPaneIds,
    bounds,
    hostKey: "host",
    initialPaneId: top,
    isPaneListComplete: window.errands !== null,
    questId: window.questId,
    storage,
    transientPaneIds,
    validPaneIds: allowed,
  });
  const scope = `${storageNames.get(storage)}-${window.questId}`;
  const notify = (text: string) => {
    notices.push(text);
  };
  const opening = usePaneOpening({ notify, scope, titleOf: (paneId) => paneId, topThreadId: top, tree });
  const ask = usePaneRequests({
    allowedPaneIds: window.errands === null ? null : allowed,
    onSplitHandled: () => {},
    perform: opening.perform,
    topThreadId: top,
    watch: {
      missionId: window.questId,
      openCount: window.openCount,
      openThread,
      splitThread: window.splitThread,
    },
  });
  const { actions } = usePaneCommands({
    allowedPaneIds: allowed,
    ask,
    client,
    mission: null,
    missionId: null,
    notify,
    onOpenErrand: () => {},
    onOpenMission: () => {},
    onSelectThread: (thread) => setSelected({ from: window, thread }),
    opening,
    openList: () => {},
    openThread: openThread === null ? null : ThreadId.make(openThread),
    scope,
    topThreadId: top,
    tree,
  });
  onPanes({ actions, notices, shown: tree.slots.map((slot) => slot.paneId) });
  return null;
}

const storageNames = new WeakMap<ArrangementStorage, number>();
let storages = 0;

const windowOf = (partial: Partial<Window> = {}): Window => ({
  errands: ["errand-a", "errand-b"],
  openCount: 1,
  openThread: null,
  questId: "quest",
  splitThread: null,
  ...partial,
});

const mountHost = (initial: Window, storage = createMemoryArrangementStorage()) => {
  if (!storageNames.has(storage)) storageNames.set(storage, ++storages);
  const root = createStandInRoot();
  roots.push(root);
  let latest: Panes | null = null;
  const onPanes = (panes: Panes) => {
    latest = panes;
  };
  const render = (window: Window) => root.render(createElement(HostProbe, { onPanes, storage, window }));
  render(initial);
  const panes = (): Panes => {
    if (latest === null) throw new Error("Expected a mounted pane host");
    return latest;
  };
  const saved = (questId = "quest") => {
    const record = loadArrangement("host", questId, null, storage);
    return record === null ? null : paneIdsOf(record.arrangement);
  };
  return { panes, render, saved, storage };
};

const press = (work: () => void) => act(work);

describe("opening errands into the panes", () => {
  it("opens a reply's errand right of its source and saves the Arrangement", () => {
    const host = mountHost(windowOf());
    press(() => host.panes().actions.openThread("quest-top", ThreadId.make("errand-a")));
    expect(host.panes().shown).toEqual(["quest-top", "errand-a"]);
    expect(host.saved()).toEqual(["quest-top", "errand-a"]);
  });

  it("waits for the thread list to name an errand before opening it", () => {
    const host = mountHost(windowOf({ errands: [] }));
    press(() => host.panes().actions.openThread("quest-top", ThreadId.make("errand-new")));
    expect(host.panes().shown).toEqual(["quest-top"]);
  });

  it("opens the errand the window names once the quest's threads arrive", () => {
    const entered = windowOf({ errands: null, openThread: "errand-b" });
    const host = mountHost(entered);
    expect(host.panes().shown).toEqual(["quest-top"]);
    host.render({ ...entered, errands: ["errand-b"] });
    expect(host.panes().shown).toEqual(["quest-top", "errand-b"]);
  });

  it("restores a quest's panes after a visit to another quest", () => {
    const first = windowOf();
    const host = mountHost(first);
    press(() => host.panes().actions.openThread("quest-top", ThreadId.make("errand-a")));
    host.render(windowOf({ errands: [], openCount: 2, questId: "other" }));
    expect(host.panes().shown).toEqual(["other-top"]);
    host.render(windowOf({ openCount: 3 }));
    expect(host.panes().shown).toEqual(["quest-top", "errand-a"]);
  });

  it("drops an errand still awaited when the owner leaves its quest", () => {
    const host = mountHost(windowOf({ errands: [] }));
    press(() => host.panes().actions.openThread("quest-top", ThreadId.make("errand-new")));
    host.render(windowOf({ errands: [], openCount: 2, questId: "other" }));
    host.render(windowOf({ errands: ["errand-new"], openCount: 3 }));
    expect(host.panes().shown).toEqual(["quest-top"]);
  });

  it("tells the owner which pane a full quest gave up", () => {
    const errands = Array.from({ length: 8 }, (_unused, index) => `errand-${index}`);
    const host = mountHost(windowOf({ errands }));
    for (const errand of errands) press(() => host.panes().actions.openThread("quest-top", ThreadId.make(errand)));
    expect(host.panes().shown).toHaveLength(8);
    expect(host.panes().notices).toEqual(["Opened errand-7 in place of errand-0, the least recently used pane"]);
  });
});

describe("splitting, closing and reopening from the pane menu", () => {
  it("splits down onto a new errand starter, which the errand it starts replaces", () => {
    const first = windowOf();
    const host = mountHost(first);
    press(() => host.panes().actions.split("quest-top", "bottom"));
    expect(host.panes().shown).toEqual(["quest-top", starterId]);
    expect(host.saved()).toEqual(["quest-top"]);
    press(() => host.panes().actions.openThread(starterId, ThreadId.make("errand-a")));
    expect(host.panes().shown).toEqual(["quest-top", "errand-a"]);
    expect(host.saved()).toEqual(["quest-top", "errand-a"]);
  });

  it("closes a pane for good and brings it back with Reopen last closed pane", () => {
    const host = mountHost(windowOf());
    press(() => host.panes().actions.openThread("quest-top", ThreadId.make("errand-a")));
    press(() => host.panes().actions.close("errand-a"));
    expect(host.panes().shown).toEqual(["quest-top"]);
    expect(host.saved()).toEqual(["quest-top"]);
    press(() => host.panes().actions.reopenClosed());
    expect(host.panes().shown).toEqual(["quest-top", "errand-a"]);
  });

  it("leaves the channel and forgets the Arrangement when the quest's last pane closes", () => {
    const host = mountHost(windowOf());
    press(() => host.panes().actions.close("quest-top"));
    expect(host.panes().shown).toEqual([channelId]);
    expect(host.saved()).toBeNull();
  });
});

describe("moving panes by a drag or from the pane menu", () => {
  it("refuses a dragged pane the quest does not have, and saves none of it", () => {
    const host = mountHost(windowOf());
    press(() => host.panes().actions.openThread("quest-top", ThreadId.make("errand-a")));
    press(() => host.panes().actions.move("other-errand", "quest-top", "right"));
    expect(host.panes().shown).toEqual(["quest-top", "errand-a"]);
    expect(host.saved()).toEqual(["quest-top", "errand-a"]);
    expect(host.panes().notices).toEqual(["That pane is not one of this quest's: open its quest to place it"]);
  });

  it("refuses an errand the thread list has not named yet", () => {
    const host = mountHost(windowOf({ errands: null }));
    press(() => host.panes().actions.move("errand-a", "quest-top", "right"));
    expect(host.panes().shown).toEqual(["quest-top"]);
  });

  it("opens a dragged errand of the quest that has no pane yet", () => {
    const host = mountHost(windowOf());
    press(() => host.panes().actions.move("errand-b", "quest-top", "right"));
    expect(host.saved()).toEqual(["quest-top", "errand-b"]);
  });

  it("moves a pane past its neighbor and saves the new order", () => {
    const host = mountHost(windowOf());
    press(() => host.panes().actions.openThread("quest-top", ThreadId.make("errand-a")));
    press(() => host.panes().actions.moveToward("errand-a", "left"));
    expect(host.saved()).toEqual(["errand-a", "quest-top"]);
  });

  it("leaves the panes as they are for a side with nowhere to move", () => {
    const host = mountHost(windowOf());
    press(() => host.panes().actions.openThread("quest-top", ThreadId.make("errand-a")));
    press(() => host.panes().actions.moveToward("quest-top", "left"));
    expect(host.saved()).toEqual(["quest-top", "errand-a"]);
  });
});
