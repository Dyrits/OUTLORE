import { describe, expect, it } from "vitest";
import { type CompanionsView, companionsMoveOf } from "../../src/shell/companionsPlaceRules";

const viewOf = (
  place: CompanionsView["place"],
  settingsSection: CompanionsView["settingsSection"] = null,
  over: Partial<CompanionsView> = {},
): CompanionsView => ({ isPermissionsOpen: false, openMission: null, place, settingsSection, ...over });

describe("where the companions are shown", () => {
  it("moves a narrow window from the page to the Workshop, and a wide one back", () => {
    expect(companionsMoveOf(false, viewOf("Companions"))).toBe("workshop");
    expect(companionsMoveOf(true, viewOf("Settings", "companions"))).toBe("page");
  });

  it("moves nothing from under an open quest, or from under Permissions", () => {
    for (const over of [{ openMission: "quest" }, { isPermissionsOpen: true }]) {
      expect(companionsMoveOf(false, viewOf("Companions", null, over))).toBeNull();
      expect(companionsMoveOf(true, viewOf("Settings", "companions", over))).toBeNull();
    }
  });

  it("leaves what the width already reaches", () => {
    expect(companionsMoveOf(true, viewOf("Companions"))).toBeNull();
    expect(companionsMoveOf(false, viewOf("Settings", "companions"))).toBeNull();
    expect(companionsMoveOf(true, viewOf("Settings", "connectors"))).toBeNull();
    expect(companionsMoveOf(false, viewOf("Lore"))).toBeNull();
  });
});
