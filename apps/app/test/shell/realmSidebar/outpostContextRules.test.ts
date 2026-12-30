import { MissionId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it, vi } from "vitest";
import { isOutpostOnShow, outpostContextActionsOf } from "../../../src/shell/realmSidebar/outpostContextRules";

const outpostActs = () => ({
  archive: vi.fn(),
  newQuest: vi.fn(),
  open: vi.fn(),
  pin: vi.fn(),
  rename: vi.fn(),
  reorder: vi.fn(),
});

const labelsOf = (actions: ReadonlyArray<{ readonly label: string }>) => actions.map((action) => action.label);

describe("an Outpost heading's secondary-click menu", () => {
  it("leaves out a move that would go nowhere and turns the pin over", () => {
    const act = outpostActs();
    const down = [WorkspaceId.make("second"), WorkspaceId.make("first")];
    const actions = outpostContextActionsOf({ isPinned: true, moveDownIds: down, moveUpIds: null }, act);
    expect(labelsOf(actions)).toEqual(["Open", "New quest here", "Unpin", "Move down", "Rename…", "Archive outpost…"]);
    actions[2]?.onPress();
    actions[3]?.onPress();
    expect(act.pin).toHaveBeenCalledWith(false);
    expect(act.reorder).toHaveBeenCalledWith(down);
  });
});

describe("whether an Outpost is on show", () => {
  const storefront = WorkspaceId.make("storefront");
  const docs = WorkspaceId.make("docs");
  const quest = MissionId.make("quest");
  const missions = [{ id: quest, workspaceId: docs }];

  it("follows the open quest, whatever channel stands behind it", () => {
    expect(isOutpostOnShow(docs, storefront, quest, missions)).toBe(true);
    expect(isOutpostOnShow(storefront, storefront, quest, missions)).toBe(false);
  });

  it("follows the channel when no quest is open", () => {
    expect(isOutpostOnShow(storefront, storefront, null, missions)).toBe(true);
    expect(isOutpostOnShow(docs, storefront, null, missions)).toBe(false);
  });
});
