import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import type { ColorScheme } from "../../../src/foundation/colorSchemeRules";
import { deriveTokens } from "../../../src/foundation/deriveTokens";
import { themePreviewsOf } from "../../../src/realms/appearance/themePreviews";

const onSystem = (system: ColorScheme) => (theme: RealmTheme, look: RealmLook) => deriveTokens(theme, look, system);
const previewOf = (label: string, look: RealmLook, system: ColorScheme) =>
  themePreviewsOf({ _tag: "Classic", name: "One" }, look, onSystem(system)).find((preview) => preview.label === label);

describe("previewing the ready-made themes", () => {
  it("shows each theme's background, surface, text and accent in the chosen Look", () => {
    // Black & white is the one theme whose colors are plain to name: white on black, and black on white.
    expect(previewOf("Black & white", "Dark", "light")?.colors).toEqual({
      accent: "#ffffff",
      page: "#000000",
      surface: "#141414",
      text: "#ffffff",
    });
    expect(previewOf("Black & white", "Light", "dark")?.colors).toEqual({
      accent: "#000000",
      page: "#ffffff",
      surface: "#f5f5f5",
      text: "#000000",
    });
  });

  it("follows the system when the Look does", () => {
    expect(previewOf("Black & white", "System", "light")?.colors.page).toBe("#ffffff");
    expect(previewOf("Black & white", "System", "dark")?.colors.page).toBe("#000000");
  });

  it("marks the Realm's own theme, and each preview chooses its theme", () => {
    const previews = themePreviewsOf({ _tag: "Classic", name: "TokyoNight" }, "Dark", onSystem("dark"));
    expect(previews.filter((preview) => preview.isChosen).map((preview) => preview.label)).toEqual(["Tokyo Night"]);
    expect(previews.map((preview) => preview.theme.name)).toEqual([
      "Outlore",
      "One",
      "Iskios",
      "BlackAndWhite",
      "Catppuccin",
      "RosePine",
      "Flexoki",
      "TokyoNight",
      "DeepNight",
      "Tide",
      "Parchment",
    ]);
  });
});
