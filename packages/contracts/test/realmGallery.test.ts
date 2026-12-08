import { Option, Schema } from "effect";
import { describe, expect, it } from "vitest";
import { RealmCrest, RealmTheme } from "../src/realms.ts";

// A Realm stores a Crest number and a ready-made theme (ADR 0035).

const decodeCrest = Schema.decodeUnknownOption(RealmCrest);
const decodeTheme = Schema.decodeUnknownOption(RealmTheme);

describe("checking a Realm's Crest and theme", () => {
  it("takes a Crest by its positive whole number", () => {
    expect(Option.getOrNull(decodeCrest({ number: 1 }))).toEqual({ number: 1 });
    for (const number of [0, -3, 1.5]) expect(Option.isNone(decodeCrest({ number })), `number ${number}`).toBe(true);
  });

  it("refuses a drawn Crest", () => {
    expect(Option.isNone(decodeCrest({ emblem: "compass", hue: 38 }))).toBe(true);
  });

  it("takes a ready-made theme and refuses a Custom one", () => {
    expect(Option.getOrNull(decodeTheme({ _tag: "Classic", name: "Flexoki" }))).toEqual({
      _tag: "Classic",
      name: "Flexoki",
    });
    expect(
      Option.isNone(
        decodeTheme({ _tag: "Custom", base: "One", contrast: 0.5, gradient: null, hue: 1, intensity: 1, texture: 1 }),
      ),
    ).toBe(true);
  });
});
