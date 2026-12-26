import { LoreEntryId, MissionId, RealmId } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { JournalScreen } from "../../src/lore/journal";
import { LoreProposalCard } from "../../src/lore/loreChanges";
import { LoreEntryRow } from "../../src/lore/loreEntryRow";
import { LoreHistoryScreen } from "../../src/lore/loreHistory";
import { NewLoreForm } from "../../src/lore/newLoreForm";
import { choose } from "../fixtures/channelListHost";
import { connectLoreHost } from "../fixtures/loreHost";
import { buttonOf, fieldOf, mount, pressTwice, shows } from "../fixtures/mountedScreen";
import { press, propsOf, typeInto } from "../fixtures/standInPage";

// An owner's action on the lore screens is sent once however fast it is pressed again, and a refusal is shown.

const noop = () => {};

const loreEntry = {
  id: LoreEntryId.make("entry"),
  isPinned: false,
  kind: "Fact" as const,
  lastUsedAt: 1_000,
  missionId: null,
  origin: null,
  savedAt: 1_000,
  savedByTitle: "A quest",
  scope: "Workspace" as const,
  scopeLabel: "Workspace atlas",
  state: "Dormant" as const,
  strength: 0.2,
  text: "Kept.",
  tokens: 4,
  updatedAt: 1_000,
  uses: 0,
};

describe("acting on lore", () => {
  it.each([
    ["Pin", "PinIntel"],
    ["Restore", "RestoreIntel"],
    ["Delete", "DeleteIntel"],
  ])("sends %s once when it is pressed twice, and shows a refusal", async (label, tag) => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(LoreEntryRow, {
        client: host.client,
        isOpen: true,
        loreEntry,
        now: 2_000,
        onHistory: noop,
        onToggle: noop,
      }),
    );
    const menu = buttonOf(page, "Actions for Kept.");
    choose(menu, label);
    choose(menu, label);
    expect(host.sent()).toEqual([tag]);
    await host.refuseAll();
    expect(page.select((element) => element.textContent === "Not now.")).not.toEqual([]);
  });

  it("sends a decision once", async () => {
    const host = await connectLoreHost();
    const proposal = { id: "proposal", kind: "Widen" as const, loreEntries: [], text: "Wider." };
    const page = await mount(createElement(LoreProposalCard, { client: host.client, proposal: proposal as never }));
    pressTwice(page, "Approve");
    press(buttonOf(page, "Decline"));
    expect(host.sent()).toEqual(["ResolveIntelProposal"]);
  });

  it("sends an undo once", async () => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(LoreHistoryScreen, { client: host.client, loreEntryId: loreEntry.id, onBack: noop }),
    );
    pressTwice(page, "Undo");
    expect(host.sent()).toEqual(["UndoIntelChange"]);
  });

  it("sends a journal entry and a briefing once each", async () => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(JournalScreen, {
        client: host.client,
        missionId: MissionId.make("quest"),
        onBack: noop,
        title: "Quest",
      }),
    );
    typeInto(fieldOf(page, "New entry"), "Done.");
    pressTwice(page, "Add");
    press(buttonOf(page, "Edit"));
    pressTwice(page, "Save");
    expect(host.sent()).toEqual(["AddJournalEntry", "RewriteBriefing"]);
  });

  it("forgets a confirmed save of new lore even when its form has closed by then", async () => {
    const host = await connectLoreHost();
    const realmId = RealmId.make("realm");
    const unanswered = { current: new Map() };
    const page = await mount(
      createElement(NewLoreForm, { client: host.client, realmId, realmName: "Realm", unanswered }),
    );
    typeInto(fieldOf(page, "New lore for the Realm"), "Kept.");
    // The button says Saving… after the first press, so the second press goes to the same element.
    const save = buttonOf(page, "Save the lore");
    press(save);
    press(save);
    expect(host.sent()).toEqual(["SaveIntel"]);
    expect(unanswered.current.has(realmId)).toBe(true);
    page.render(null);
    await host.confirmAll();
    expect(unanswered.current.has(realmId)).toBe(false);
  });

  it("keeps an edit open while it is refused, and closes it once it is saved", async () => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(LoreEntryRow, {
        client: host.client,
        isOpen: true,
        loreEntry,
        now: 2_000,
        onHistory: noop,
        onToggle: noop,
      }),
    );
    choose(buttonOf(page, "Actions for Kept."), "Edit");
    press(buttonOf(page, "Save"));
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
    press(buttonOf(page, "Save"));
    expect(shows(page, "Not now.")).toBe(false);
    await host.confirmAll();
    expect(shows(page, "Save")).toBe(false);
  });

  it("forgets a briefing's refusal on Cancel, and closes the rewrite once it is saved", async () => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(JournalScreen, {
        client: host.client,
        missionId: MissionId.make("quest"),
        onBack: noop,
        title: "Quest",
      }),
    );
    press(buttonOf(page, "Edit"));
    press(buttonOf(page, "Save"));
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
    press(buttonOf(page, "Cancel"));
    press(buttonOf(page, "Edit"));
    expect(shows(page, "Not now.")).toBe(false);
    press(buttonOf(page, "Save"));
    await host.confirmAll();
    expect(shows(page, "Save")).toBe(false);
  });

  it("empties the new entry box once the entry is added, but keeps what was typed meanwhile", async () => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(JournalScreen, {
        client: host.client,
        missionId: MissionId.make("quest"),
        onBack: noop,
        title: "Quest",
      }),
    );
    const box = fieldOf(page, "New entry");
    typeInto(box, "Done.");
    press(buttonOf(page, "Add"));
    await host.confirmAll();
    expect(box.value).toBe("");
    typeInto(box, "More.");
    press(buttonOf(page, "Add"));
    typeInto(box, "Still typing.");
    await host.confirmAll();
    expect(box.value).toBe("Still typing.");
  });

  it("keeps a rewrite opened after Cancel open when the earlier save is answered", async () => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(JournalScreen, {
        client: host.client,
        missionId: MissionId.make("quest"),
        onBack: noop,
        title: "Quest",
      }),
    );
    press(buttonOf(page, "Edit"));
    press(buttonOf(page, "Save"));
    press(buttonOf(page, "Cancel"));
    press(buttonOf(page, "Edit"));
    await host.confirmAll();
    expect(shows(page, "Save")).toBe(true);
  });

  it("takes no typing in a rewrite while its save is on the way", async () => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(JournalScreen, {
        client: host.client,
        missionId: MissionId.make("quest"),
        onBack: noop,
        title: "Quest",
      }),
    );
    press(buttonOf(page, "Edit"));
    const isLocked = () =>
      ["Briefing", "Entry for this rewrite"].map((label) => propsOf(fieldOf(page, label)).readOnly === true);
    expect(isLocked()).toEqual([false, false]);
    press(buttonOf(page, "Save"));
    expect(isLocked()).toEqual([true, true]);
  });

  it("keeps an entry retyped to the same words while the first is on its way", async () => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(JournalScreen, {
        client: host.client,
        missionId: MissionId.make("quest"),
        onBack: noop,
        title: "Quest",
      }),
    );
    const box = fieldOf(page, "New entry");
    typeInto(box, "Done.");
    press(buttonOf(page, "Add"));
    typeInto(box, "Other.");
    typeInto(box, "Done.");
    await host.confirmAll();
    expect(box.value).toBe("Done.");
  });

  it("keeps a later save's marker when an earlier save from a closed form is confirmed", async () => {
    const host = await connectLoreHost();
    const realmId = RealmId.make("realm");
    const unanswered = { current: new Map() };
    const form = () => createElement(NewLoreForm, { client: host.client, realmId, realmName: "Realm", unanswered });
    const first = await mount(form());
    typeInto(fieldOf(first, "New lore for the Realm"), "First.");
    press(buttonOf(first, "Save the lore"));
    first.render(null);
    const second = await mount(form());
    typeInto(fieldOf(second, "New lore for the Realm"), "Second.");
    press(buttonOf(second, "Save the lore"));
    await host.confirmAll(1);
    expect(unanswered.current.get(realmId)?.text).toBe("Second.");
  });

  it("keeps an edit opened after Cancel open when the earlier save is answered", async () => {
    const host = await connectLoreHost();
    const page = await mount(
      createElement(LoreEntryRow, {
        client: host.client,
        isOpen: true,
        loreEntry,
        now: 2_000,
        onHistory: noop,
        onToggle: noop,
      }),
    );
    choose(buttonOf(page, "Actions for Kept."), "Edit");
    press(buttonOf(page, "Save"));
    expect(propsOf(fieldOf(page, "Lore text")).readOnly).toBe(true);
    press(buttonOf(page, "Cancel"));
    choose(buttonOf(page, "Actions for Kept."), "Edit");
    await host.confirmAll();
    expect(shows(page, "Save")).toBe(true);
  });
});
