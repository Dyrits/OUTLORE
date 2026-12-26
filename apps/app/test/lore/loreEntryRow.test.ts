import { LoreEntryId } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { LoreEntryRow } from "../../src/lore/loreEntryRow";
import { loreScopeLineOf } from "../../src/lore/loreRows";
import { choose } from "../fixtures/channelListHost";
import { connectLoreHost } from "../fixtures/loreHost";
import { buttonOf, fieldOf, mount } from "../fixtures/mountedScreen";
import { propsOf, typeInto } from "../fixtures/standInPage";

// A lore row's two widths and what its menu does without opening the row (CHG-1082).

const loreEntry = {
  id: LoreEntryId.make("entry"),
  isPinned: true,
  kind: "Decision" as const,
  lastUsedAt: 1_000,
  missionId: null,
  origin: null,
  savedAt: 1_000,
  savedByTitle: null,
  scope: "Workspace" as const,
  scopeLabel: "Workspace atlas",
  state: "Active" as const,
  strength: 1,
  text: "Money is in cents.",
  tokens: 4,
  updatedAt: 1_000,
  uses: 0,
};

const rowOf = async (isWide: boolean) => {
  const host = await connectLoreHost();
  const calls: string[] = [];
  const page = await mount(
    createElement(LoreEntryRow, {
      client: host.client,
      isOpen: false,
      isWide,
      loreEntry,
      now: 1_000,
      onHistory: () => calls.push("history"),
      onToggle: () => calls.push("toggle"),
    }),
  );
  return { calls, host, page };
};

const reads = (page: Awaited<ReturnType<typeof rowOf>>["page"], text: string) =>
  page.select((element) => element.textContent === text).length > 0;

describe("a lore row", () => {
  it("names its kind and age apart where there is room", async () => {
    const { page } = await rowOf(true);
    expect(reads(page, "Decision")).toBe(true);
    expect(reads(page, loreScopeLineOf(loreEntry))).toBe(true);
    expect(loreScopeLineOf(loreEntry)).toBe("Outpost atlas · pinned");
  });

  it("says them in the line under its text where there is not", async () => {
    const { page } = await rowOf(false);
    expect(reads(page, "Decision")).toBe(false);
    expect(reads(page, "Outpost atlas · Decision · pinned · just now")).toBe(true);
  });

  it("unpins, opens its history, and opens itself to be edited from its menu", async () => {
    const { calls, host, page } = await rowOf(true);
    const menu = buttonOf(page, "Actions for Money is in cents.");
    choose(menu, "History");
    choose(menu, "Edit");
    choose(menu, "Unpin");
    expect(calls).toEqual(["history", "toggle"]);
    expect(host.sent()).toEqual(["PinIntel"]);
  });

  it("keeps what was typed when Edit is chosen again, and offers no History that would drop it", async () => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(LoreEntryRow, {
        client: host.client,
        isOpen: true,
        loreEntry,
        now: 1_000,
        onHistory: () => {},
        onToggle: () => {},
      }),
    );
    const menu = () => buttonOf(page, "Actions for Money is in cents.");
    choose(menu(), "Edit");
    typeInto(fieldOf(page, "Lore text"), "Money is in whole cents.");
    choose(menu(), "Edit");
    expect(propsOf(fieldOf(page, "Lore text")).value).toBe("Money is in whole cents.");
    expect(() => choose(menu(), "History")).toThrow("no History");
  });
});
