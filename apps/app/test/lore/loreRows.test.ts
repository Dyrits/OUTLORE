import { type LoreEntry, LoreEntryId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { loreDetailFieldsOf, loreMatchesSearch, loreMetaLineOf, loreRowsFor } from "../../src/lore/loreRows";

const day = 24 * 60 * 60 * 1000;
const now = 100 * day;

const entryOf = (overrides: Partial<LoreEntry> = {}): LoreEntry => ({
  id: LoreEntryId.make("lore-1"),
  isPinned: false,
  kind: "Fact",
  lastUsedAt: now - 3 * day,
  missionId: null,
  origin: null,
  savedAt: now - 5 * day,
  savedByTitle: "Standards refactor",
  scope: "Workspace",
  scopeLabel: "Workspace outlore",
  state: "Active",
  strength: 0.82,
  text: "A trailing semicolon-echo makes a wrapped command report exit 0.",
  tokens: 104,
  updatedAt: now - 5 * day,
  uses: 0,
  ...overrides,
});

describe("the meta line of a collapsed lore row", () => {
  it("says the scope, the kind and how long ago it was saved in one short line, and nothing of a state that is only active", () => {
    expect(loreMetaLineOf(entryOf(), now)).toBe("Outpost outlore · Fact · 5 days ago");
  });

  it("says it is pinned", () => {
    expect(loreMetaLineOf(entryOf({ isPinned: true }), now)).toBe("Outpost outlore · Fact · pinned · 5 days ago");
  });

  it("names a dormant or archived entry's state", () => {
    expect(loreMetaLineOf(entryOf({ state: "Dormant" }), now)).toContain("dormant");
    expect(loreMetaLineOf(entryOf({ state: "Archived" }), now)).toContain("archived");
  });
});

describe("the details of an opened lore entry", () => {
  const fieldsOf = (overrides: Partial<LoreEntry> = {}) =>
    Object.fromEntries(loreDetailFieldsOf(entryOf(overrides)).map(({ label, value }) => [label, value]));

  it("labels who saved it, its state, strength, use and size apart from the text", () => {
    expect(fieldsOf({ uses: 3 })).toMatchObject({
      "Saved by": '"Standards refactor"',
      Size: "104 tokens",
      State: "Active",
      Strength: "82%",
      Use: "used 3 times",
    });
    expect(Object.keys(fieldsOf())).toEqual(["Saved by", "Saved", "State", "Strength", "Use", "Size"]);
  });

  it("says you saved it when no quest did, and notes a change after the save and a pin", () => {
    const fields = fieldsOf({ isPinned: true, savedByTitle: null, updatedAt: now - day });
    expect(fields["Saved by"]).toBe("You");
    expect(fields.State).toBe("Active, pinned");
    expect(fields.Changed).toBeDefined();
  });

  it("ends with what the entry rests on when it has an origin", () => {
    const fields = loreDetailFieldsOf(
      entryOf({ origin: { entryNumber: 4, excerpt: "Chose Effect.", from: null, kind: "JournalEntry" } }),
    );
    expect(fields.at(-1)).toEqual({ label: "Source", value: "From journal entry 4: Chose Effect." });
  });
});

describe("searching the lore on show", () => {
  it("matches the text, the scope, the kind and who saved it, whatever the case", () => {
    const entry = entryOf();
    for (const query of ["SEMICOLON", "outlore", "fact", "standards"])
      expect(loreMatchesSearch(entry, query)).toBe(true);
  });

  it("matches everything for a blank search and nothing for a word that is not there", () => {
    expect(loreMatchesSearch(entryOf(), "   ")).toBe(true);
    expect(loreMatchesSearch(entryOf(), "kubernetes")).toBe(false);
  });
});

describe("the rows the list draws", () => {
  const first = entryOf({ id: LoreEntryId.make("a"), text: "Alpha rule" });
  const second = entryOf({ id: LoreEntryId.make("b"), text: "Beta fact" });

  it("keeps the order the service gave, and only the entries the search matches", () => {
    expect(loreRowsFor([first, second], "").map((entry) => entry.id)).toEqual(["a", "b"]);
    expect(loreRowsFor([first, second], "beta").map((entry) => entry.id)).toEqual(["b"]);
  });
});
