import { describe, expect, it } from "vitest";
import { indentOf } from "../../src/ui/listRowRules";

describe("indenting a row of a list", () => {
  it("steps each level beneath the first by the same amount", () => {
    expect([indentOf(0), indentOf(1), indentOf(2)]).toEqual([4, 22, 40]);
  });
});
