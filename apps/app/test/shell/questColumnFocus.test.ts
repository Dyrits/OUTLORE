import { act, createElement } from "react";
import { describe, expect, it } from "vitest";
import { frameRolesOf } from "../../src/foundation/frameRoles";
import { palettes } from "../../src/foundation/palettes";
import { ThemeProvider } from "../../src/foundation/theme";
import { startFocus } from "../../src/shell/columns/columnFocus";
import { ColumnSlot, type ColumnSlotProps } from "../../src/shell/columns/columnSlot";
import { QuestColumn } from "../../src/shell/columns/questColumn";
import { calm, connectHost } from "../fixtures/columnHostFixtures";
import { flush } from "../fixtures/fakeRealmHost";
import { createStandInPage } from "../fixtures/standInPage";

const noop = () => {};

describe("taking the focus in the quest column", () => {
  it("sends the focus asked of a quest still loading to the column's frame, which keeps it once it arrives", async () => {
    const { client } = await connectHost();
    const page = createStandInPage();
    const column = createElement(QuestColumn, {
      client,
      focus: { target: { column: "quest", focus: startFocus } },
      onBack: noop,
      onClose: noop,
      onOpenMission: noop,
      onOpenQuest: noop,
      onOpenThread: noop,
      outpostId: calm.workspaceId,
      questId: calm.id,
      tabMemory: { current: null },
    });
    const slot: ColumnSlotProps = {
      children: column,
      frame: frameRolesOf(null, palettes.one.light),
      gap: 0,
      isLastShown: true,
      kind: "quest",
      notches: { isStraddling: false, left: [], paddingLeft: 0, paddingRight: 0, right: [] },
      planned: { kind: "quest", width: 500 },
    };
    // Nothing is read yet, so the quest's top thread is not known.
    page.render(createElement(ThemeProvider, null, createElement(ColumnSlot, slot)));
    expect(page.focused().id).toBe("column-quest");

    await act(async () => {
      await flush();
    });
    expect(page.byId("column-quest")?.textContent).toContain("Quest calm");
    expect(page.focused().id).toBe("column-quest");
    expect(page.focused().isConnected).toBe(true);

    page.unmount();
    client.close();
  });
});
