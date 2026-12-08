import type { RealmTheme } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../../src/foundation/themeContext";
import { themeGallery } from "../../../src/foundation/themes/themeGallery";
import { RealmAppearanceRows } from "../../../src/realms/appearance";

const markupOf = (theme: RealmTheme) =>
  renderToStaticMarkup(
    createElement(
      ThemeProvider,
      { look: "Dark", realmTheme: theme },
      createElement(RealmAppearanceRows, { look: "Dark", onChangeLook: () => {}, onChangeTheme: () => {}, theme }),
    ),
  );

const buttonsOf = (markup: string) => markup.match(/<button[^>]*>/g) ?? [];

describe("choosing a Realm's theme", () => {
  it("offers each ready-made theme as a button named by it, with the Realm's own one pressed", () => {
    const buttons = buttonsOf(markupOf({ _tag: "Classic", name: "TokyoNight" }));
    for (const { label } of themeGallery) {
      const named = label.replace("&", "&amp;");
      const button = buttons.find((candidate) => candidate.includes(`aria-label="${named}"`));
      expect(button, label).toContain(`aria-pressed="${label === "Tokyo Night"}"`);
    }
  });

  it("offers the Look too, and nothing to tune a theme with", () => {
    const markup = markupOf({ _tag: "Classic", name: "TokyoNight" });
    expect(markup).toContain('aria-label="Appearance"');
    for (const control of ["Theme style", "Custom", "Hue", "Intensity", "Contrast", "Gradient", "Shuffle", "Undo"])
      expect(markup).not.toContain(control);
  });
});
