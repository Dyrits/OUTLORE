import { describe, expect, it } from "vitest";
import { createRealmRequestOf, initialRealmCreationDraftOf } from "../../src/realmManagement/realmCreationRules";

// Hand-written entries: the owner's set is not needed to test the draft.
const entries = [
  { family: "Beasts", name: "Gilded Stag", number: 11, shape: "Shield", symbol: "Stag" },
  { family: "Stars", name: "Morning Star", number: 12, shape: "Shield", symbol: "Star" },
];

describe("starting a Create Realm draft", () => {
  it("picks a Crest of the set and keeps the seeded theme and Look", () => {
    const draft = initialRealmCreationDraftOf(entries, () => 0.6);
    expect(draft.name).toBe("");
    expect(draft.look).toBe("System");
    expect(draft.theme).toEqual({ _tag: "Classic", name: "Neutral" });
    expect(draft.crest).toEqual({ number: 12 });
  });

  it("gives every seed a Crest of its own", () => {
    expect(initialRealmCreationDraftOf(entries, () => 0.1).crest).toEqual({ number: 11 });
  });

  it("starts from Crest 6 when the app holds no Crest", () => {
    expect(initialRealmCreationDraftOf([], () => 0.5).crest).toEqual({ number: 6 });
  });
});

describe("building the CreateRealm request", () => {
  it("trims the name and carries the Crest, theme, and Look", () => {
    const draft = {
      ...initialRealmCreationDraftOf(entries, () => 0.4),
      look: "Dark",
      name: "  Pro  ",
      theme: { _tag: "Classic", name: "One" },
    } as const;
    expect(createRealmRequestOf(draft)).toEqual({
      _tag: "CreateRealm",
      crest: draft.crest,
      look: "Dark",
      name: "Pro",
      theme: { _tag: "Classic", name: "One" },
    });
  });
});
