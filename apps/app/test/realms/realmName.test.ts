import { describe, expect, it } from "vitest";
import { realmNameProblemOf } from "../../src/realms/realmName";

describe("naming a new Realm", () => {
  it("refuses a name that is only whitespace", () => {
    expect(realmNameProblemOf("   ")).toContain("Name the Realm");
  });

  it("refuses a name past 80 characters", () => {
    expect(realmNameProblemOf("x".repeat(81))).toContain("80");
  });

  it("accepts a padded name of 80 characters", () => {
    expect(realmNameProblemOf(` ${"x".repeat(80)} `)).toBeNull();
  });
});
