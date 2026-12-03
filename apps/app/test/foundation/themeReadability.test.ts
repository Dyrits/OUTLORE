import type { ClassicThemeName, RealmTheme } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { contrastOf } from "../../src/foundation/colorMix";
import type { ColorScheme } from "../../src/foundation/colorSchemeRules";
import { controlStylesOf } from "../../src/foundation/controlStyles";
import { type AccessibilityFloors, type DerivedTheme, deriveTokens } from "../../src/foundation/deriveTokens";
import { messageStylesOf } from "../../src/foundation/messageStyles";
import type { Palette } from "../../src/foundation/palettes";

// Realm workspaces, acceptance 12: for every Classic theme and every Custom theme across its control ranges and Looks, each
// text color reaches 4.5:1 on its surfaces (including every gradient stop) and each icon or control border 3:1.

const classics: ReadonlyArray<ClassicThemeName> = [
  "One",
  "Iskios",
  "BlackAndWhite",
  "Catppuccin",
  "RosePine",
  "Flexoki",
  "TokyoNight",
];
const schemes: ReadonlyArray<ColorScheme> = ["dark", "light"];
const floors: ReadonlyArray<AccessibilityFloors> = [
  { increasedContrast: false, reduceTransparency: false },
  { increasedContrast: true, reduceTransparency: true },
];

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
const backdropInks: ReadonlyArray<Token> = ["text", "textSecondary", "textMuted", "textDim", "onGround", "accentText"];

const midpointOf = (first: string, second: string) =>
  `#${[1, 3, 5]
    .map((at) =>
      Math.round((Number.parseInt(first.slice(at, at + 2), 16) + Number.parseInt(second.slice(at, at + 2), 16)) / 2)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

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
  const stops = theme.gradientStops;
  const backdrops = [...stops, ...stops.slice(1).map((stop, index) => midpointOf(stops[index] ?? stop, stop))];
  for (const backdrop of backdrops)
    for (const ink of backdropInks) check(`${ink} on gradient ${backdrop}`, theme.colors[ink], backdrop, textFloor);
  const styles = controlStylesOf(theme.colors);
  check("chosen answer", styles.answerTextPrimary.color, styles.answerPrimary.backgroundColor, textFloor);
  if ("borderColor" in styles.answerPrimary) failures.push(`${name}: answerPrimary overrides edge border`);
  check("primary button", styles.buttonText.color, styles.button.backgroundColor, textFloor);
  check("primary button outline", styles.button.borderColor, theme.colors.page, graphicFloor);
  check("send button outline", messageStylesOf(theme.colors).sendButton.borderColor, theme.colors.canvas, graphicFloor);
  return failures;
};

describe("keeping every theme readable (acceptance 12)", () => {
  it("meets the floors in every Classic theme, Look and accessibility setting", () => {
    const failures: string[] = [];
    for (const name of classics)
      for (const scheme of schemes)
        for (const accessibility of floors) {
          const look = scheme === "dark" ? "Dark" : "Light";
          const theme = deriveTokens({ _tag: "Classic", name }, look, scheme, accessibility);
          failures.push(...failuresOf(`${name} ${look}`, theme, accessibility));
        }
    expect(failures.slice(0, 20)).toEqual([]);
  });

  it("meets the floors across the Custom controls, every gradient stop included", () => {
    const failures: string[] = [];
    for (const base of classics)
      for (let hue = 0; hue < 360; hue += 30)
        for (const intensity of [0, 0.5, 1])
          for (const contrast of [0, 0.5, 1])
            for (const scheme of schemes)
              for (const accessibility of floors) {
                const look = scheme === "dark" ? "Dark" : "Light";
                const custom: RealmTheme = {
                  _tag: "Custom",
                  base,
                  contrast,
                  gradient: {
                    angle: 135,
                    stops: [
                      { hue, position: 0 },
                      { hue: (hue + 120) % 360, position: 0.5 },
                      { hue: (hue + 240) % 360, position: 1 },
                    ],
                    type: "Linear",
                  },
                  hue,
                  intensity,
                  texture: 1,
                };
                const theme = deriveTokens(custom, look, scheme, accessibility);
                failures.push(...failuresOf(`${base} ${hue}/${intensity}/${contrast} ${look}`, theme, accessibility));
              }
    expect(failures.slice(0, 20)).toEqual([]);
  });
});
