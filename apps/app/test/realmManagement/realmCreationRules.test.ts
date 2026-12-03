import { describe, expect, it } from "vitest";
import { createRealmRequestOf, initialRealmCreationDraftOf } from "../../src/realmManagement/realmCreationRules";

describe("starting a Create Realm draft", () => {
  it("shuffles the Crest and keeps the seeded theme and Look", () => {
    const draft = initialRealmCreationDraftOf(0.4);
    expect(draft.name).toBe("");
    expect(draft.look).toBe("System");
    expect(draft.theme).toEqual({ _tag: "Classic", name: "Iskios" });
    expect(draft.crest.emblem).not.toBe("");
    expect(draft.crest.hue).toBeGreaterThanOrEqual(0);
    expect(draft.crest.hue).toBeLessThanOrEqual(360);
  });

  it("gives every seed a Crest of its own", () => {
    const crests = new Set([0.1, 0.4, 0.7].map((seed) => JSON.stringify(initialRealmCreationDraftOf(seed).crest)));
    expect(crests.size).toBeGreaterThan(1);
  });
});

describe("building the CreateRealm request", () => {
  it("trims the name and carries the Crest, theme, and Look", () => {
    const draft = {
      ...initialRealmCreationDraftOf(0.4),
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
