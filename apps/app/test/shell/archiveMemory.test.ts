import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { type ArchiveMemory, ArchiveScreen } from "../../src/shell/archivePage";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount } from "../fixtures/mountedScreen";
import { press, propsOf, typeInto } from "../fixtures/standInPage";

// The Archive is left and opened again when a quest is opened from it (CHG-1070).

const archiveOf = async (memory: ArchiveMemory) => {
  const host = await connectHeldHost({ reads: { ReadChronicle: [] } });
  return mount(createElement(ArchiveScreen, { client: host.client, memory, onOpen: () => {} }));
};

describe("coming back to the Archive", () => {
  it("finds the tab and the search it was left on", async () => {
    const memory: ArchiveMemory = { current: { search: "", tab: "Archived" } };
    const first = await archiveOf(memory);
    typeInto(fieldOf(first, "Search archive"), "rounding");
    press(buttonOf(first, "History"));
    expect(memory.current).toEqual({ search: "rounding", tab: "History" });

    const second = await archiveOf(memory);
    expect(propsOf(buttonOf(second, "History"))["aria-selected"]).toBe(true);
    press(buttonOf(second, "Archived"));
    expect(propsOf(fieldOf(second, "Search archive")).value).toBe("rounding");
  });
});
