import { describe, expect, it } from "vitest";
import {
  initialSettingsSection,
  settingsGroups,
  settingsSectionOf,
  settingsSections,
} from "../../src/settings/settingsSections";

describe("the Settings sections", () => {
  it("holds the Connectors section, where the Charter's Code Mode switch went", () => {
    expect(settingsSections.map((section) => section.id)).toContain("connectors");
  });

  it("holds the Reserves section, the usage report that used to be a place of its own", () => {
    expect(settingsSections.map((section) => section.id)).toContain("reserves");
  });

  it("lists no Permissions section: the permissions are part of the Companions section", () => {
    expect(settingsSections.map((section) => section.id)).not.toContain("permissions");
    expect(settingsSections.map((section) => section.label)).not.toContain("Permissions");
    expect(settingsSections.map((section) => section.id)).toContain("companions");
  });
});

describe("the Workshop's initial section", () => {
  it("is the first section of the menu, Look and feel, now that Permissions no longer leads it", () => {
    expect(initialSettingsSection).toBe(settingsSections[0].id);
    expect(initialSettingsSection).toBe("defaults");
  });
});

describe("a narrow window's Workshop list", () => {
  it("holds every section once but Reserves, which the More tab lists", () => {
    const grouped = settingsGroups.flatMap((group) => group.sections);
    const others = settingsSections.map((section) => section.id).filter((id) => id !== "reserves");
    expect([...grouped].sort()).toEqual([...others].sort());
  });

  it("names a section as the menu does", () => {
    expect(settingsSectionOf("remote")).toMatchObject({ id: "remote", label: "Remote access" });
  });
});
