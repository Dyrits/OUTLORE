import type { RealmTheme } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../../src/foundation/themeContext";
import { RealmAppearanceRows } from "../../../src/realms/appearance";

const markupOf = (theme: RealmTheme) =>
  renderToStaticMarkup(
    createElement(
      ThemeProvider,
      { look: "Dark", realmTheme: theme },
      createElement(RealmAppearanceRows, { look: "Dark", onChangeLook: () => {}, onChangeTheme: () => {}, theme }),
    ),
  );

describe("choosing a Realm's theme", () => {
  it("offers the ready-made theme and the Look, and nothing to tune a theme with", () => {
    const markup = markupOf({ _tag: "Classic", name: "TokyoNight" });
    expect(markup).toContain("Tokyo Night");
    expect(markup).toContain('aria-label="Appearance"');
    for (const control of ["Theme style", "Custom", "Hue", "Intensity", "Contrast", "Gradient", "Shuffle", "Undo"])
      expect(markup).not.toContain(control);
  });
});
