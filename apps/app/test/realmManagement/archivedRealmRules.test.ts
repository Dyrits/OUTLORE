import { describe, expect, it } from "vitest";
import { isErasureConfirmedFor, matchingArchivedRealmsOf } from "../../src/realmManagement/archivedRealmRules";

describe("searching the archived Realms", () => {
  const realms = [{ name: "Alpha" }, { name: "Beta" }];

  it("lists every Realm while nothing is searched", () => {
    expect(matchingArchivedRealmsOf(realms, "  ")).toEqual(realms);
  });

  it("lists the Realms whose names contain the search, whatever its case", () => {
    expect(matchingArchivedRealmsOf(realms, " ALP ")).toEqual([{ name: "Alpha" }]);
  });
});

describe("confirming the erasure of an archived Realm", () => {
  it("holds for the archive the owner was asked about", () => {
    expect(isErasureConfirmedFor(10, 10)).toBe(true);
  });

  it("lapses once the Realm is archived anew or restored", () => {
    expect(isErasureConfirmedFor(10, 20)).toBe(false);
    expect(isErasureConfirmedFor(10, null)).toBe(false);
  });

  it("is absent before the owner is asked", () => {
    expect(isErasureConfirmedFor(null, null)).toBe(false);
  });
});
