import { describe, expect, it } from "vitest";
import { deriveTokens } from "../../src/foundation/deriveTokens";
import { galleryThemeOf, themeGallery } from "../../src/foundation/themeGallery";

describe("listing the ready-made themes", () => {
  it("names them in the order the specification lists them", () => {
    expect(themeGallery.map(({ label }) => label)).toEqual([
      "Neutral",
      "Outlore",
      "One",
      "Iskios",
      "Black & white",
      "Catppuccin",
      "Rosé Pine",
      "Flexoki",
      "Tokyo Night",
      "Deep Night",
      "Tide",
      "Parchment",
    ]);
  });

  it("draws a Realm with the colors and style of its own entry", () => {
    const drawn = deriveTokens({ _tag: "Classic", name: "Flexoki" }, "Light", "dark");
    // Flexoki's paper and ink (documentation/research/classic-theme-palettes-2026-12-02.md).
    expect(drawn.colors.page).toBe("#fffcf0");
    expect(drawn.colors.text).toBe("#100f0f");
    expect(drawn.style).toBe(galleryThemeOf("Flexoki").style);
  });
});
