import type { RealmTheme } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { contrastOf } from "../../src/foundation/colorMix";
import { deriveTokens } from "../../src/foundation/deriveTokens";

const custom: RealmTheme = {
  _tag: "Custom",
  base: "Flexoki",
  contrast: 0.9,
  gradient: {
    angle: 135,
    stops: [
      { hue: 20, position: 0 },
      { hue: 200, position: 1 },
    ],
    type: "Linear",
  },
  hue: 295,
  intensity: 1,
  texture: 1,
};

describe("deriving a Realm theme's tokens", () => {
  it("derives a Custom theme as its base, in each Look and accessibility setting", () => {
    for (const look of ["Dark", "Light"] as const)
      for (const increasedContrast of [false, true])
        expect(deriveTokens(custom, look, "dark", { increasedContrast })).toEqual(
          deriveTokens({ _tag: "Classic", name: "Flexoki" }, look, "dark", { increasedContrast }),
        );
  });

  it("tightens contrast floors under the system's Increased Contrast", () => {
    const { colors } = deriveTokens({ _tag: "Classic", name: "Iskios" }, "Dark", "dark", { increasedContrast: true });
    expect(contrastOf(colors.text, colors.surface)).toBeGreaterThanOrEqual(7.0);
    expect(contrastOf(colors.edge, colors.surface)).toBeGreaterThanOrEqual(4.5);
  });
});
