import { act, createElement, Suspense, startTransition, use } from "react";
import { afterEach, describe, expect, it } from "vitest";
import {
  type Arrangement,
  leafOf,
  loadArrangement,
  type PaneTreeHandle,
  paneIdsOf,
  saveArrangement,
  usePaneTree,
} from "../../src/shell/arrangement";
import { openPane } from "../../src/shell/arrangement/arrangement";
import { arrangementStorageKey, createMemoryArrangementStorage } from "../../src/shell/arrangement/arrangementStore";
import type { UsePaneTreeOptions } from "../../src/shell/arrangement/usePaneTree";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const bounds = { height: 600, width: 2000 };
const roots: StandInRoot[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
});

type ProbeProps = { readonly onHandle: (handle: PaneTreeHandle) => void; readonly options: UsePaneTreeOptions };

// A component that draws nothing, which hands each render's pane tree to the test.
function PaneTreeProbe({ onHandle, options }: ProbeProps) {
  onHandle(usePaneTree(options));
  return null;
}

const neverLoads = new Promise<never>(() => {});

// A quest that never finishes loading suspends after its pane tree has rendered, so React drops that render.
function SuspendingProbe({ isLoading, ...props }: ProbeProps & { readonly isLoading: boolean }) {
  props.onHandle(usePaneTree(props.options));
  if (isLoading) use(neverLoads);
  return null;
}

const mountPaneTree = (initial: UsePaneTreeOptions) => {
  const root = createStandInRoot();
  roots.push(root);
  const handles: PaneTreeHandle[] = [];
  const onHandle = (handle: PaneTreeHandle) => {
    handles.push(handle);
  };
  const render = (options: UsePaneTreeOptions) => root.render(createElement(PaneTreeProbe, { onHandle, options }));
  render(initial);
  const handleOf = (): PaneTreeHandle => {
    const handle = handles.at(-1);
    if (handle === undefined) throw new Error("Expected a mounted pane tree");
    return handle;
  };
  return { handleOf, render };
};

const shownOf = (handle: PaneTreeHandle) => (handle.arrangement === null ? [] : paneIdsOf(handle.arrangement));

const savedPanesOf = (storage: UsePaneTreeOptions["storage"], questId = "quest") => {
  const saved = loadArrangement("host", questId, null, storage);
  return saved === null ? null : paneIdsOf(saved.arrangement);
};

const storageWith = (arrangement: Arrangement) => {
  const storage = createMemoryArrangementStorage();
  saveArrangement("host", "quest", { arrangement, folded: [], recency: paneIdsOf(arrangement) }, storage, 100);
  return storage;
};

const optionsOf = (partial: Partial<UsePaneTreeOptions>): UsePaneTreeOptions => ({
  bounds,
  hostKey: "host",
  initialPaneId: "quest",
  questId: "quest",
  ...partial,
});

const twoPanes = openPane(leafOf("quest"), "quest", "errand-a");

describe("keeping saved panes while a quest's pane list loads", () => {
  it("keeps a saved pane that a list not marked complete omits, through a later list and a change", () => {
    const storage = storageWith(twoPanes);
    const pane = mountPaneTree(optionsOf({ storage, validPaneIds: ["quest", "errand-b"] }));
    pane.render(optionsOf({ isPaneListComplete: true, storage, validPaneIds: ["quest", "errand-a", "errand-b"] }));
    act(() => {
      pane.handleOf().open("errand-a", "errand-b");
    });
    expect(savedPanesOf(storage)).toEqual(["quest", "errand-a", "errand-b"]);
  });

  it("hides a pane a complete list omits and shows it again when a later list has it, before any change", () => {
    const storage = storageWith(twoPanes);
    const pane = mountPaneTree(optionsOf({ isPaneListComplete: true, storage, validPaneIds: ["quest"] }));
    expect(shownOf(pane.handleOf())).toEqual(["quest"]);
    expect(savedPanesOf(storage)).toEqual(["quest", "errand-a"]);
    pane.render(optionsOf({ isPaneListComplete: true, storage, validPaneIds: ["quest", "errand-a"] }));
    expect(shownOf(pane.handleOf())).toEqual(["quest", "errand-a"]);
  });

  it("keeps a pane opened before the complete list includes it through an intervening change", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ isPaneListComplete: true, storage, validPaneIds: ["quest"] }));
    act(() => {
      pane.handleOf().open("quest", "errand-new");
    });
    expect(shownOf(pane.handleOf())).toEqual(["quest"]);
    act(() => {
      pane.handleOf().open("quest", "errand-x");
    });
    pane.render(optionsOf({ isPaneListComplete: true, storage, validPaneIds: ["quest", "errand-new", "errand-x"] }));
    expect(shownOf(pane.handleOf())).toEqual(["quest", "errand-x", "errand-new"]);
    expect(savedPanesOf(storage)).toEqual(["quest", "errand-x", "errand-new"]);
  });

  it("shows the quest's first pane when a complete list has none of the saved panes", () => {
    const storage = storageWith(openPane(leafOf("errand-a"), "errand-a", "errand-b"));
    const pane = mountPaneTree(optionsOf({ isPaneListComplete: true, storage, validPaneIds: ["quest"] }));
    expect(shownOf(pane.handleOf())).toEqual(["quest"]);
  });
});

describe("saving pane changes across quests", () => {
  it("saves the first change after returning to a quest changed once before", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ storage }));
    act(() => {
      pane.handleOf().open("quest", "errand-a");
    });
    pane.render(optionsOf({ initialPaneId: "other", questId: "other", storage }));
    pane.render(optionsOf({ storage }));
    act(() => {
      pane.handleOf().open("errand-a", "errand-b");
    });
    expect(savedPanesOf(storage)).toEqual(["quest", "errand-a", "errand-b"]);
  });

  it("forgets the Arrangement when the last pane closes, so the quest opens with its first pane again", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ storage }));
    act(() => pane.handleOf().close("quest"));
    expect(shownOf(pane.handleOf())).toEqual([]);
    expect(savedPanesOf(storage)).toBeNull();
    pane.render(optionsOf({ initialPaneId: "other", questId: "other", storage }));
    pane.render(optionsOf({ storage }));
    expect(shownOf(pane.handleOf())).toEqual(["quest"]);
  });
});

describe("acting on the committed quest", () => {
  it("applies a change to the shown quest after React discards a render of another quest", async () => {
    const storage = createMemoryArrangementStorage();
    const root = createStandInRoot();
    roots.push(root);
    const handles = new Map<string, PaneTreeHandle>();
    const treeOf = (questId: string) =>
      createElement(
        Suspense,
        { fallback: null },
        createElement(SuspendingProbe, {
          isLoading: questId === "other",
          onHandle: (handle) => handles.set(questId, handle),
          options: optionsOf({ initialPaneId: questId, questId, storage }),
        }),
      );
    root.render(treeOf("quest"));
    const committed = handles.get("quest");
    await act(async () => startTransition(() => root.render(treeOf("other"))));
    await act(async () => {
      committed?.open("quest", "errand-a");
    });
    expect(savedPanesOf(storage)).toEqual(["quest", "errand-a"]);
  });
});

describe("opening a quest beside a pane kept open", () => {
  it("opens the first pane right of the kept pane when nothing is saved", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ keptPaneId: "channel", storage }));
    expect(shownOf(pane.handleOf())).toEqual(["channel", "quest"]);
  });

  it("adds the kept pane left of a restored arrangement", () => {
    const pane = mountPaneTree(optionsOf({ keptPaneId: "channel", storage: storageWith(twoPanes) }));
    expect(shownOf(pane.handleOf())).toEqual(["channel", "quest", "errand-a"]);
  });

  it("keeps no record once only an auxiliary pane is left", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ auxiliaryPaneIds: ["channel"], keptPaneId: "channel", storage }));
    expect(savedPanesOf(storage)).toEqual(["channel", "quest"]);
    act(() => {
      pane.handleOf().close("quest");
    });
    expect(shownOf(pane.handleOf())).toEqual(["channel"]);
    expect(savedPanesOf(storage)).toBeNull();
  });
});

describe("showing panes that belong to no quest", () => {
  it("records nothing, whatever the owner does with them", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ initialPaneId: "channel", questId: null, storage }));
    act(() => {
      pane.handleOf().open("channel", "other");
    });
    expect(shownOf(pane.handleOf())).toEqual(["channel", "other"]);
    expect(storage.getItem(arrangementStorageKey)).toBeNull();
  });

  it("opens a quest next beside the pane that stays", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ initialPaneId: "channel", questId: null, storage }));
    pane.render(optionsOf({ keptPaneId: "channel", storage }));
    expect(shownOf(pane.handleOf())).toEqual(["channel", "quest"]);
  });
});

describe("keeping transient panes out of the saved arrangement", () => {
  it("saves the tree without the transient panes and keeps them in the window", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ storage, transientPaneIds: ["errand-starter"] }));
    act(() => {
      pane.handleOf().open("quest", "errand-starter");
    });
    expect(shownOf(pane.handleOf())).toEqual(["quest", "errand-starter"]);
    expect(savedPanesOf(storage)).toEqual(["quest"]);
  });

  it("keeps a saved tree of transient panes only from writing a record at all", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(
      optionsOf({ initialPaneId: "errand-starter", storage, transientPaneIds: ["errand-starter"] }),
    );
    act(() => {
      pane.handleOf().equalize();
    });
    expect(savedPanesOf(storage)).toBeNull();
  });
});

describe("the pane menu's actions on the tree", () => {
  it("shares every split equally again", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ storage }));
    act(() => {
      pane.handleOf().open("quest", "errand-a");
    });
    const divider = pane.handleOf().dividers[0] ?? failNoDivider();
    act(() => {
      pane.handleOf().resize(divider, 0.8);
    });
    act(() => {
      pane.handleOf().equalize();
    });
    const saved = loadArrangement("host", "quest", null, storage);
    expect(saved?.arrangement._tag).toBe("Split");
    if (saved?.arrangement._tag === "Split") expect(saved.arrangement.weights).toEqual([0.5, 0.5]);
  });

  it("expands one pane by folding the others to their notches", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ storage }));
    act(() => {
      pane.handleOf().open("quest", "errand-a");
    });
    act(() => {
      pane.handleOf().expand("quest");
    });
    expect(pane.handleOf().folded).toEqual(["errand-a"]);
    expect(pane.handleOf().slots.map((slot) => slot.paneId)).toEqual(["quest"]);
  });

  it("puts a new pane in the place of its starter", () => {
    const storage = createMemoryArrangementStorage();
    const pane = mountPaneTree(optionsOf({ storage }));
    act(() => {
      pane.handleOf().open("quest", "errand-starter");
    });
    act(() => {
      pane.handleOf().replace("errand-starter", "errand-a");
    });
    expect(shownOf(pane.handleOf())).toEqual(["quest", "errand-a"]);
    expect(savedPanesOf(storage)).toEqual(["quest", "errand-a"]);
  });
});

const failNoDivider = (): never => {
  throw new Error("Expected a divider between two open panes");
};
