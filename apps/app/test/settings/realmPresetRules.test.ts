import type { Tier } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { tierStackOf, withoutTierStackOf, withTierStackOf } from "../../src/settings/realmPresetRules";

const stack: Tier = {
  accountId: null,
  backups: [],
  effort: "high",
  harness: "claude",
  model: "claude-opus-5-5",
};
const other: Tier = { ...stack, effort: "low" };

describe("reading the Companion a Realm brings to a tier", () => {
  it("finds none in a Realm without presets", () => {
    expect(tierStackOf(null, "Light")).toBeNull();
  });

  it("finds the preset named for the tier, whatever its case", () => {
    expect(tierStackOf({ custom: [{ name: " light", stack }], tierNames: {} }, "Light")).toEqual(stack);
  });

  it("finds the preset named as the Realm names the tier", () => {
    const presets = { custom: [{ name: "Scrappy", stack }], tierNames: { Light: "scrappy" } };
    expect(tierStackOf(presets, "Light")).toEqual(stack);
  });

  it("leaves a tier to the Workshop when no preset carries its name", () => {
    expect(tierStackOf({ custom: [{ name: "Scrappy", stack }], tierNames: {} }, "Light")).toBeNull();
  });
});

describe("giving a tier its own Companion in a Realm", () => {
  it("adds a preset named for the tier", () => {
    expect(withTierStackOf(null, "Heavy", stack)).toEqual({ custom: [{ name: "Heavy", stack }], tierNames: {} });
  });

  it("replaces the stack of the preset the tier already uses and keeps the others", () => {
    const presets = {
      custom: [
        { name: "Scrappy", stack },
        { name: "Heavy", stack },
      ],
      tierNames: { Light: "Scrappy" },
    };
    const next = withTierStackOf(presets, "Light", other);
    expect(next.custom).toEqual([
      { name: "Scrappy", stack: other },
      { name: "Heavy", stack },
    ]);
    expect(next.tierNames).toEqual({ Light: "Scrappy" });
  });
});

describe("returning a tier to the Workshop's Companion", () => {
  it("removes the tier's preset and its name", () => {
    const presets = {
      custom: [
        { name: "Scrappy", stack },
        { name: "Heavy", stack },
      ],
      tierNames: { Light: "Scrappy" },
    };
    expect(withoutTierStackOf(presets, "Light")).toEqual({ custom: [{ name: "Heavy", stack }], tierNames: {} });
  });

  it("keeps a preset another tier still uses", () => {
    const presets = { custom: [{ name: "Scrappy", stack }], tierNames: { Heavy: "Scrappy", Light: "Scrappy" } };
    expect(withoutTierStackOf(presets, "Light")).toEqual({
      custom: [{ name: "Scrappy", stack }],
      tierNames: { Heavy: "Scrappy" },
    });
  });

  it("takes a preset another tier shares out of the reset tier's reach when it bears that tier's own name", () => {
    const presets = { custom: [{ name: "Light", stack }], tierNames: { Balanced: "Light", Heavy: "light" } };
    const next = withoutTierStackOf(presets, "Light");
    expect(tierStackOf(next, "Light")).toBeNull();
    expect(tierStackOf(next, "Balanced")).toEqual(stack);
    expect(tierStackOf(next, "Heavy")).toEqual(stack);
  });

  it("renames a shared preset to a name no other preset or tier holds", () => {
    const presets = {
      custom: [
        { name: "Light", stack },
        { name: "Balanced", stack: other },
      ],
      tierNames: { Balanced: "Light", Heavy: "Balanced 2" },
    };
    const next = withoutTierStackOf(presets, "Light");
    expect(tierStackOf(next, "Balanced")).toEqual(stack);
    expect(tierStackOf(next, "Heavy")).toBeNull();
    expect(next.custom.map((preset) => preset.name)).toEqual(["Balanced 3", "Balanced"]);
  });

  it("does not bring back an unused preset bearing the tier's own name", () => {
    const presets = {
      custom: [
        { name: "Scrappy", stack },
        { name: "Light", stack: other },
      ],
      tierNames: { Light: "Scrappy" },
    };
    expect(withoutTierStackOf(presets, "Light")).toEqual({ custom: [], tierNames: {} });
  });
});
