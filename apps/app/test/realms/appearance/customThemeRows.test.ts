import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../../src/foundation/themeContext";
import { CustomThemeRows } from "../../../src/realms/appearance/customThemeRows";
import {
  type CustomTheme,
  chooseGradient,
  defaultCustomThemeOf,
} from "../../../src/realms/appearance/themeEditorRules";

const solid: CustomTheme = { ...defaultCustomThemeOf("One"), hue: 217 };
const linear = chooseGradient(solid, "Linear");

const markupOf = (value: CustomTheme) =>
  renderToStaticMarkup(
    createElement(
      ThemeProvider,
      { look: "Dark", realmTheme: value },
      createElement(CustomThemeRows, { canUndo: false, onChange: () => {}, onUndo: () => {}, value }),
    ),
  );

const radiosOf = (markup: string) => markup.match(/<[a-z]+[^>]*role="radio"[^>]*>/g) ?? [];
const namesOf = (markup: string) => radiosOf(markup).map((tag) => tag.match(/aria-label="([^"]*)"/)?.[1] ?? null);

describe("reading the Custom theme editor aloud", () => {
  it("names every step by its full value, the ones without a visible tick included", () => {
    const names = namesOf(markupOf(linear));
    for (const name of ["10%", "30%", "45°", "20%", "Auto"]) expect(names).toContain(name);
    expect(names).not.toContain("");
  });

  it("groups the steps as radios rather than a slider that would hide them", () => {
    expect(markupOf(linear)).not.toContain('role="slider"');
  });

  it("offers each hue as one field naming the exact value instead of 24 stops", () => {
    const markup = markupOf(linear);
    for (const name of ["Hue, 217°", "Stop 1 hue, 217°", "Stop 2 hue, 262°"])
      expect(markup).toContain(`aria-label="${name}"`);
    expect(namesOf(markup)).not.toContain("15°");
  });
});

describe("showing the Custom backdrop in the editor", () => {
  it("previews the gradient beside its controls, as the page may be covered", () => {
    const markup = markupOf(linear);
    expect(markup).toContain('aria-label="Backdrop preview"');
    expect(markup).toContain("linear-gradient(135deg");
  });

  it("previews nothing when the theme paints no backdrop", () => {
    expect(markupOf(solid)).not.toContain('aria-label="Backdrop preview"');
  });
});
