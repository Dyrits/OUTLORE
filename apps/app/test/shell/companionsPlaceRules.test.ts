import { describe, expect, it } from "vitest";
import { companionsMoveOf } from "../../src/shell/companionsPlaceRules";

describe("where the companions are shown", () => {
  it("moves a narrow window from the page to the Workshop, and a wide one back", () => {
    expect(companionsMoveOf(false, "Companions", null, false)).toBe("workshop");
    expect(companionsMoveOf(true, "Settings", "companions", false)).toBe("page");
  });

  it("moves nothing from under an open quest", () => {
    expect(companionsMoveOf(false, "Companions", null, true)).toBeNull();
    expect(companionsMoveOf(true, "Settings", "companions", true)).toBeNull();
  });

  it("leaves what the width already reaches", () => {
    expect(companionsMoveOf(true, "Companions", null, false)).toBeNull();
    expect(companionsMoveOf(false, "Settings", "companions", false)).toBeNull();
    expect(companionsMoveOf(true, "Settings", "connectors", false)).toBeNull();
    expect(companionsMoveOf(false, "Lore", null, false)).toBeNull();
  });
});
