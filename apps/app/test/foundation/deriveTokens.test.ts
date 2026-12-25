import { describe, expect, it } from "vitest";
import { contrastOf } from "../../src/foundation/colorMix";
import { deriveTokens } from "../../src/foundation/deriveTokens";

describe("deriving a Realm theme's tokens", () => {
  it("tightens contrast floors under the system's Increased Contrast", () => {
    const { colors } = deriveTokens({ _tag: "Classic", name: "Iskios" }, "Dark", "dark", { increasedContrast: true });
    expect(contrastOf(colors.text, colors.surface)).toBeGreaterThanOrEqual(7.0);
    expect(contrastOf(colors.edge, colors.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("says whether the system asks for Increased Contrast, so a softened outline can firm up (CHG-1064)", () => {
    const derived = (increasedContrast: boolean) =>
      deriveTokens({ _tag: "Classic", name: "Iskios" }, "Dark", "dark", { increasedContrast });
    expect([derived(true).isContrasted, derived(false).isContrasted]).toEqual([true, false]);
  });
});
