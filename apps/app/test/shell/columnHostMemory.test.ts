import { act, createElement, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { initialColumnState } from "../../src/shell/columns/columnState";
import { useColumnMemory } from "../../src/shell/columns/useColumnMemory";
import { readLastOutpost } from "../../src/shell/lastOutpost";
import { createMemoryViewStorage } from "../../src/shell/outpostViews";
import { noop } from "../fixtures/columnHostFixtures";
import { flush } from "../fixtures/fakeRealmHost";
import { createStandInRoot } from "../fixtures/standInRoot";

// A component that draws nothing, which mounts the columns' memory on a stand-in quest, so its effects run.
function LastOutpostProbe() {
  const [columns, setColumns] = useState(initialColumnState);
  const [, setQuestListShown] = useState(false);
  useColumnMemory({
    channelRequest: null,
    columns,
    errandOpenCount: 0,
    errandsRequest: null,
    missionId: null,
    onOpenMission: noop,
    onOpenThread: noop,
    openCount: 0,
    openThread: null,
    quest: {
      areQuestsListed: true,
      channel: { id: "outpost-a", name: "Outpost A" },
      detail: null,
      mission: null,
      missions: [],
      startFailure: null,
      startQuest: () => Promise.resolve(),
      threads: [],
      topThreadId: null,
    },
    questTabMemory: { current: null },
    setColumns,
    setQuestListShown,
    tabMemory: undefined,
  });
  return null;
}

describe("remembering the last Outpost", () => {
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

  afterEach(() => {
    if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
    else Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  });

  it("records the Outpost the columns stand on, which the window's Home opens on", async () => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: createMemoryViewStorage() });
    const root = createStandInRoot();
    root.render(createElement(LastOutpostProbe));
    await act(async () => {
      await flush();
    });
    expect(readLastOutpost({ hostKey: "local", realmId: "iskios" })).toEqual({
      id: "outpost-a",
      name: "Outpost A",
    });
    root.unmount();
  });
});
