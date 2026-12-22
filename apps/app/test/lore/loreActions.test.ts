import { LoreEntryId, MissionId, RealmId } from "@outlore/contracts";
import { act, createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeProvider } from "../../src/foundation/theme";
import { JournalScreen } from "../../src/lore/journal";
import { LoreProposalCard } from "../../src/lore/loreChanges";
import { LoreEntryRow } from "../../src/lore/loreEntryRow";
import { LoreHistoryScreen } from "../../src/lore/loreHistory";
import { NewLoreForm } from "../../src/lore/newLoreForm";
import { flush } from "../fixtures/fakeRealmHost";
import { connectLoreHost } from "../fixtures/loreHost";
import {
  createStandInPage,
  type PageElement,
  press,
  propsOf,
  type StandInPage,
  typeInto,
} from "../fixtures/standInPage";

// An owner's action on the lore screens is sent once however fast it is pressed again, and a refusal is shown.

const noop = () => {};

const pages: StandInPage[] = [];
afterEach(() => {
  for (const page of pages.splice(0)) page.unmount();
});

const mount = async (node: ReactNode) => {
  const page = createStandInPage();
  pages.push(page);
  page.render(createElement(ThemeProvider, null, node));
  await act(async () => {
    await flush();
  });
  return page;
};

const buttonOf = (page: StandInPage, text: string): PageElement => {
  // react-native-web draws a Pressable as the element that hears the click, with its label inside.
  const found = page.select((element) => "onClick" in propsOf(element) && element.textContent === text)[0];
  if (found === undefined) throw new Error(`No button reads ${text}.`);
  return found;
};

const fieldOf = (page: StandInPage, label: string): PageElement => {
  const found = page.select((element) => element.getAttribute("aria-label") === label)[0];
  if (found === undefined) throw new Error(`No field is labelled ${label}.`);
  return found;
};

const pressTwice = (page: StandInPage, text: string) => {
  press(buttonOf(page, text));
  press(buttonOf(page, text));
};

const shows = (page: StandInPage, text: string) => page.select((element) => element.textContent === text).length > 0;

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
    pressTwice(page, label);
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
    press(buttonOf(page, "Edit"));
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
    press(buttonOf(page, "Edit"));
    press(buttonOf(page, "Save"));
    expect(propsOf(fieldOf(page, "Lore text")).readOnly).toBe(true);
    press(buttonOf(page, "Cancel"));
    press(buttonOf(page, "Edit"));
    await host.confirmAll();
    expect(shows(page, "Save")).toBe(true);
  });
});
