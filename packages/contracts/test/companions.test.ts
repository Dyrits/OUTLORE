import {
  companionPresetsErrorOf,
  maxBackups,
  presetNameKeyOf,
  Ritual,
  type Tier,
  tierLabelOf,
} from "@outlore/contracts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

const stack: Tier = {
  accountId: null,
  backups: [],
  effort: "high",
  harness: "claude",
  model: "claude-opus-5-5",
};

describe("normalizing and validating Companion preset names", () => {
  it("normalizes preset names by trimming whitespace and lowering letter case", () => {
    expect(presetNameKeyOf("  Balanced  ")).toBe("balanced");
    expect(presetNameKeyOf("Default")).toBe("default");
  });

  it("returns a tier's custom label when set and falls back to the tier's own name", () => {
    expect(tierLabelOf({ Balanced: "Everyday" }, "Balanced")).toBe("Everyday");
    expect(tierLabelOf({ Balanced: "Everyday" }, "Heavy")).toBe("Heavy");
    expect(tierLabelOf(null, "Light")).toBe("Light");
    expect(tierLabelOf(void 0, "Light")).toBe("Light");
  });

  it("accepts distinct preset names and shared tier labels", () => {
    expect(
      companionPresetsErrorOf({
        custom: [
          { name: "Everyday", stack },
          { name: "Heavy", stack },
        ],
        tierNames: { Balanced: "Everyday", Light: "Everyday" },
      }),
    ).toBeNull();
  });

  it("refuses the reserved name Default in custom presets and tier labels regardless of case", () => {
    expect(companionPresetsErrorOf({ custom: [{ name: " default ", stack }], tierNames: {} })).toBe(
      "Default is reserved. Choose another name.",
    );
    expect(companionPresetsErrorOf({ custom: [], tierNames: { Light: "DEFAULT" } })).toBe(
      "Default is reserved. Choose another name.",
    );
  });

  it("refuses duplicate custom preset names regardless of letter case or surrounding spaces", () => {
    expect(
      companionPresetsErrorOf({
        custom: [
          { name: "Review", stack },
          { name: " review ", stack },
        ],
        tierNames: {},
      }),
    ).toBe("That preset name is already in use. Choose another name.");
  });
});

describe("validating Ritual fallback limits", () => {
  it("limits Ritual fallbacks to maxBackups", () => {
    const companion = { accountId: null, effort: "default" as const, harness: "claude" as const, model: "m" };
    const base = {
      id: "ritual-1",
      instruction: "Check",
      isOn: true,
      isOutpostArchived: false,
      lastRunAt: null,
      lastRunState: null,
      missionId: "mission-1",
      nextRunAt: null,
      originMissionId: null,
      primary: companion,
      schedule: { _tag: "Daily" as const, time: "07:00" },
      scope: [],
      threadId: "thread-1",
      title: "Morning",
    };
    const decode = Schema.decodeUnknownSync(Ritual);
    expect(() => decode({ ...base, fallbacks: Array.from({ length: maxBackups }, () => companion) })).not.toThrow();
    expect(() => decode({ ...base, fallbacks: Array.from({ length: maxBackups + 1 }, () => companion) })).toThrow();
  });
});
