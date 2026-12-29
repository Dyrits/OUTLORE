import { type LoreEntry, LoreEntryId } from "@outlore/contracts";
import { createElement, Fragment } from "react";
import { describe, expect, it } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import { LoreChosenPanel, LoreList, useLoreSelection } from "../../src/lore/loreList";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount, shows } from "../fixtures/mountedScreen";
import { press, propsOf, type StandInPage, typeInto } from "../fixtures/standInPage";

// The wide Lore page: a write from the panel beside the list, while another entry takes that panel (CHG-1090).

const entryOf = (id: string, text: string): LoreEntry => ({
  id: LoreEntryId.make(id),
  isPinned: false,
  kind: "Fact",
  lastUsedAt: 1_000,
  missionId: null,
  origin: null,
  savedAt: 1_000,
  savedByTitle: null,
  scope: "Workspace",
  scopeLabel: "Workspace atlas",
  state: "Active",
  strength: 1,
  text,
  tokens: 4,
  updatedAt: 1_000,
  uses: 0,
});

const entries = [entryOf("cents", "Money is in cents."), entryOf("dates", "Dates are in UTC.")];

function WideLore({ client }: { client: ServiceClient }) {
  const selection = useLoreSelection();
  const listed = { client, deleted: [], entries, onHistory: () => {}, selection };
  return createElement(
    Fragment,
    null,
    createElement(LoreList, { ...listed, isWide: true }),
    createElement(LoreChosenPanel, listed),
  );
}

const choose = (page: StandInPage, text: string) => {
  const row = page.select((element) => element.getAttribute("aria-label")?.startsWith(`${text}.`) === true)[0];
  if (row === undefined) throw new Error(`No row says ${text}.`);
  press(row);
};

/** Saves a rewritten first entry, then gives the panel to the second while the host has yet to answer. */
const savingThenAway = async () => {
  const host = await connectHeldHost();
  const page = await mount(createElement(WideLore, { client: host.client }));
  choose(page, "Money is in cents.");
  press(buttonOf(page, "Edit"));
  typeInto(fieldOf(page, "Lore text"), "Money is in whole cents.");
  press(buttonOf(page, "Save"));
  choose(page, "Dates are in UTC.");
  return { host, page };
};

describe("a save from the panel beside the lore list", () => {
  it("is still on its way when its entry comes back, and is not sent twice", async () => {
    const { host, page } = await savingThenAway();
    choose(page, "Money is in cents.");
    expect(propsOf(fieldOf(page, "Lore text")).readOnly).toBe(true);
    press(buttonOf(page, "Save"));
    expect(host.sent()).toEqual(["EditIntel"]);
  });

  it("says its refusal when its entry comes back, with the typed text kept", async () => {
    const { host, page } = await savingThenAway();
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(false);
    choose(page, "Money is in cents.");
    expect(shows(page, "Not now.")).toBe(true);
    expect(propsOf(fieldOf(page, "Lore text")).value).toBe("Money is in whole cents.");
  });

  it("closes the edit once accepted, though another entry had the panel", async () => {
    const { host, page } = await savingThenAway();
    await host.confirmAll();
    choose(page, "Money is in cents.");
    expect(page.select((element) => element.getAttribute("aria-label") === "Lore text")).toEqual([]);
  });
});
