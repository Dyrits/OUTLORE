import { Dimensions } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import { columnStateOfView } from "../../src/shell/columns";
import { mountedColumnsOf } from "../../src/shell/columns/columnHostRules";
import { columnPlanOf } from "../../src/shell/columns/columnPlan";
import { closedColumn, foldedColumn, initialColumnState, revealedColumn } from "../../src/shell/columns/columnState";
import {
  createMemoryViewStorage,
  defaultOutpostView,
  type OutpostView,
  type Place,
  rememberErrandPanelOpen,
  saveOutpostView,
} from "../../src/shell/outpostViews";
import {
  calm,
  channelRequests,
  connectHost,
  errandOne,
  markupOf,
  prime,
  requestsOf,
  wideWindow,
} from "../fixtures/columnHostFixtures";

// Folding the columns and the notches on their edges (realm-workspaces, task 62).

describe("folding the columns and the notches on their edges", () => {
  const wide = { islandGap: 0, isSidebarShownDocked: false, sidebarWidth: 284, windowWidth: 1600 };
  // The place the columns stand on: the default Realm's host and the listed Outpost, as the memory of task 07 computes it.
  const place: Place = { hostKey: "local", outpostId: "outpost-a", realmId: "iskios" };
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  // A static render opens on the view the device store holds, so the folds a place was left with are the only way in.
  const openOnDeviceView = (view: OutpostView, isErrandPanelOpen = false) => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: createMemoryViewStorage() });
    saveOutpostView(place, view);
    rememberErrandPanelOpen(isErrandPanelOpen);
  };

  afterEach(() => {
    if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
    else Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  });

  it("offers each column's Fold while two or more show", async () => {
    Dimensions.set({ window: wideWindow });
    const { client } = await connectHost();
    await prime(client, requestsOf(calm));
    const markup = markupOf(client, { missionId: calm.id });
    expect(markup).toContain('aria-label="Fold the channel"');
    expect(markup).toContain('aria-label="Fold the quest"');
    // The quest column is shown, so the head's button hides it.
    expect(markup).toContain('aria-label="Hide quests"');
    // The errand panel is closed on this device, so the errand column offers nothing.
    expect(markup).not.toContain('aria-label="Fold the errand"');
    client.close();
  });

  it("keeps a channel that was shown mounted while it is folded, and its notch brings it back unfolded", () => {
    const folded = foldedColumn(initialColumnState, "channel");
    const plan = columnPlanOf({ ...wide, ...folded });
    expect(plan.columns.map((column) => column.kind)).toEqual(["quest"]);
    expect(plan.away).toEqual(["channel"]);
    // The channel stays mounted out of sight, keeping the pane that holds its tab, scroll and draft.
    expect(mountedColumnsOf(folded, plan, new Set(["channel", "quest"]))).toEqual(["channel", "quest"]);
    // Its notch presses revealedColumn, so the same pane shows again, with the draft it never lost.
    const revealed = revealedColumn(folded, "channel");
    expect(columnPlanOf({ ...wide, ...revealed }).columns.map((column) => column.kind)).toEqual(["channel", "quest"]);
  });

  it("folds the channel: the quest column stands alone without a Fold, and the channel's notch is on its edge", async () => {
    Dimensions.set({ window: wideWindow });
    openOnDeviceView({ ...defaultOutpostView, foldedColumns: ["channel"] });
    const { client } = await connectHost();
    await prime(client, channelRequests);
    const markup = markupOf(client);
    expect(markup).toContain('aria-label="Open Outpost A"');
    for (const fold of ["Fold the channel", "Fold the quest", "Fold the errand"]) {
      expect(markup).not.toContain(`aria-label="${fold}"`);
    }
    client.close();
  });

  it("folds the quest with the errand shown: the quest's notch stands before the errand and brings the quest back", async () => {
    Dimensions.set({ window: wideWindow });
    const view: OutpostView = { ...defaultOutpostView, foldedColumns: ["quest"], questId: "calm" };
    openOnDeviceView(view, true);
    const { client } = await connectHost();
    await prime(client, [
      ...requestsOf(calm),
      { _tag: "ReadMission", missionId: calm.id, threadId: errandOne.id },
      { _tag: "ReadThreadAnchors", threadId: errandOne.id },
    ]);
    const markup = markupOf(client, { missionId: calm.id, openThread: errandOne.id });
    // The quest column is away with its quest open, so its notch names the quest; the errand column carries it.
    expect(markup).toContain('aria-label="Open Quest calm"');
    expect(markup).toContain('aria-label="Fold the errand"');
    expect(markup).not.toContain('aria-label="Fold the quest"');
    client.close();
    // Pressing the notch presses revealedColumn: the quest column back unfolded, between the channel and the errand.
    const state = columnStateOfView(view, true);
    expect(columnPlanOf({ ...wide, ...state }).columns.map((column) => column.kind)).toEqual(["channel", "errand"]);
    const revealed = revealedColumn(state, "quest");
    expect(columnPlanOf({ ...wide, ...revealed }).columns.map((column) => column.kind)).toEqual([
      "channel",
      "quest",
      "errand",
    ]);
  });

  it("with the errand panel closed, the Errands notch on the quest opens the errand list", async () => {
    Dimensions.set({ window: wideWindow });
    const { client } = await connectHost();
    await prime(client, requestsOf(calm));
    const markup = markupOf(client, { missionId: calm.id });
    // The quest column is the last one shown, so Errands hangs from its right edge.
    expect(markup).toContain('aria-label="Open Errands"');
    client.close();
    // A press opens the errand panel on its list: the panel back, no errand opened in it.
    expect(revealedColumn(initialColumnState, "errand").isErrandPanelOpen).toBe(true);
    openOnDeviceView({ ...defaultOutpostView, questId: "calm" }, true);
    const reopened = await connectHost();
    await prime(reopened.client, requestsOf(calm));
    const withErrands = markupOf(reopened.client, { missionId: calm.id });
    expect(withErrands).toContain("Errand one");
    expect(withErrands).toContain("Errand two");
    reopened.client.close();
  });

  it("the Quests notch on the channel opens the quest list, and a column shown alone has no Fold", async () => {
    Dimensions.set({ window: wideWindow });
    openOnDeviceView({ ...defaultOutpostView, isQuestPanelShown: false });
    const { client } = await connectHost();
    await prime(client, channelRequests);
    const markup = markupOf(client);
    // The channel alone: New quest and Quests hang from its right edge, and no column offers a Fold.
    expect(markup).toContain('aria-label="New quest"');
    expect(markup).toContain('aria-label="Open Quests"');
    // The notch alone leads back to the quest list: the head has no second button with the same crossed swords.
    expect(markup).not.toContain('aria-label="Show quests"');
    for (const fold of ["Fold the channel", "Fold the quest", "Fold the errand"]) {
      expect(markup).not.toContain(`aria-label="${fold}"`);
    }
    client.close();
    // A press brings the quest panel back on its list: the panel shown, with no quest opened in it.
    expect(revealedColumn(closedColumn(initialColumnState, "quest"), "quest").isQuestPanelShown).toBe(true);
  });
});
