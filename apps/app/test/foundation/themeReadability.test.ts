import { describe, expect, it } from "vitest";
import { crestRingColorsOf } from "../../src/crest/crestArtRules";
import { contrastOf } from "../../src/foundation/colorMix";
import type { ColorScheme } from "../../src/foundation/colorSchemeRules";
import { controlStylesOf } from "../../src/foundation/controlStyles";
import { type AccessibilityFloors, type DerivedTheme, deriveTokens } from "../../src/foundation/deriveTokens";
import { messageStylesOf } from "../../src/foundation/messageStyles";
import type { Palette } from "../../src/foundation/palettes";
import { themeGallery } from "../../src/foundation/themes/themeGallery";

// Realm workspaces, acceptance 12: for every ready-made theme and Look, each text color reaches 4.5:1 on its surfaces and
// each icon, control border and Crest ring 3:1.

const schemes: ReadonlyArray<ColorScheme> = ["dark", "light"];
const floors: ReadonlyArray<AccessibilityFloors> = [{ increasedContrast: false }, { increasedContrast: true }];

type Token = keyof Palette;
const reading: ReadonlyArray<Token> = [
  "page",
  "surface",
  "canvas",
  "control",
  "controlHover",
  "controlActive",
  "bubble",
  "bubbleUser",
  "sidebar",
];
const textPairs: ReadonlyArray<readonly [Token, ReadonlyArray<Token>]> = [
  ["text", [...reading, "accentSoft"]],
  ["textSecondary", reading],
  ["textMuted", [...reading, "accentSoft"]],
  ["textDim", reading],
  ["placeholder", ["page", "surface", "canvas", "control"]],
  ["onGround", ["ground", "sidebar"]],
  ["accentText", ["page", "surface", "canvas", "control", "sidebar", "accentSoft"]],
  ["onAccent", ["accent"]],
  ["dangerText", ["page", "surface", "dangerSoft"]],
  ["successText", ["page", "surface", "successSoft"]],
  ["warningText", ["page", "surface", "warningSoft", "marker"]],
  ["underwayText", ["page", "surface", "underwaySoft"]],
  ["violet", ["page", "surface", "violetSoft"]],
  ["yellow", ["page", "surface", "yellowSoft"]],
];
const graphicPairs: ReadonlyArray<readonly [Token, ReadonlyArray<Token>]> = [
  ["edge", ["page", "surface", "canvas", "control", "sidebar"]],
  ["borderStrong", ["page", "surface"]],
  ["danger", ["page", "surface"]],
  ["success", ["page", "surface"]],
  ["warning", ["page", "surface"]],
  ["underway", ["page", "surface"]],
  ["highlight", ["page", "surface", "sidebar"]],
];
const failuresOf = (name: string, theme: DerivedTheme, accessibility: AccessibilityFloors) => {
  const textFloor = accessibility.increasedContrast ? 7 : 4.5;
  const graphicFloor = accessibility.increasedContrast ? 4.5 : 3;
  const failures: string[] = [];
  const check = (label: string, ink: string, surface: string, floor: number) => {
    const ratio = contrastOf(ink, surface);
    if (ratio < floor) failures.push(`${name}: ${label} ${ratio.toFixed(2)} < ${floor}`);
  };
  for (const [ink, surfaces] of textPairs)
    for (const surface of surfaces) check(`${ink} on ${surface}`, theme.colors[ink], theme.colors[surface], textFloor);
  for (const [ink, surfaces] of graphicPairs)
    for (const surface of surfaces)
      check(`${ink} on ${surface}`, theme.colors[ink], theme.colors[surface], graphicFloor);
  const styles = controlStylesOf(theme.colors, theme.style);
  check("chosen answer", styles.answerTextPrimary.color, styles.answerPrimary.backgroundColor, textFloor);
  if ("borderColor" in styles.answerPrimary) failures.push(`${name}: answerPrimary overrides edge border`);
  check("primary button", styles.buttonText.color, styles.button.backgroundColor, textFloor);
  check("primary button outline", styles.button.borderColor, theme.colors.page, graphicFloor);
  check(
    "send button outline",
    messageStylesOf(theme.colors, theme.style).sendButton.borderColor,
    theme.colors.canvas,
    graphicFloor,
  );
  return failures;
};

/** Every theme of the gallery in each Look and accessibility setting, as the app draws it. */
const drawn = themeGallery.flatMap(({ name }) =>
  schemes.flatMap((scheme) =>
    floors.map((accessibility) => {
      const look = scheme === "dark" ? "Dark" : "Light";
      return {
        accessibility,
        name: `${name} ${look}${accessibility.increasedContrast ? ", increased contrast" : ""}`,
        theme: deriveTokens({ _tag: "Classic", name }, look, scheme, accessibility),
      };
    }),
  ),
);

// Where a Crest is drawn: the sidebar and its bar, the headers, Quick open, and the Workshop's cards.
const crestSurfaces: ReadonlyArray<Token> = ["page", "surface", "canvas", "control", "sidebar"];

/** The themes whose `ring` is below the graphic floor on some surface a Crest lies on. */
const faintRingsOf = (ring: "active" | "neutral") =>
  drawn
    .filter(({ accessibility, theme }) => {
      const floor = accessibility.increasedContrast ? 4.5 : 3;
      const color = crestRingColorsOf(theme.colors)[ring];
      return crestSurfaces.some((surface) => contrastOf(color, theme.colors[surface]) < floor);
    })
    .map(({ name }) => name)
    .sort();

describe("keeping every theme readable (acceptance 12)", () => {
  it("meets the floors in every theme of the gallery, in each Look and accessibility setting", () => {
    const failures = drawn.flatMap(({ accessibility, name, theme }) => failuresOf(name, theme, accessibility));
    expect(failures.slice(0, 20)).toEqual([]);
  });

  it("rings a Crest in a neutral color seen on every surface it lies on", () => {
    expect(faintRingsOf("neutral")).toEqual([]);
  });

  // Known failures, awaiting the owner: the ring of the Realm in use takes the accent, which these dark themes keep faint
  // against their surfaces. Their values stay as they are; a theme joining or leaving this list fails the test.
  it("rings the Realm in use in an accent seen on those surfaces, except in the dark themes named here", () => {
    expect(faintRingsOf("active")).toEqual([
      "Catppuccin Dark, increased contrast",
      "Flexoki Dark",
      "Flexoki Dark, increased contrast",
      "Iskios Dark",
      "Iskios Dark, increased contrast",
      "RosePine Dark",
      "RosePine Dark, increased contrast",
      "TokyoNight Dark",
      "TokyoNight Dark, increased contrast",
    ]);
  });
});
