import { describe, expect, it } from "vitest";
import { monoPalettes } from "../../src/foundation/monoPalettes";
import type { Palette } from "../../src/foundation/palettes";
import { graphicPairs, keepReadable, textPairs } from "../../src/foundation/readableTokens";
import { galleryThemeOf } from "../../src/foundation/themeGallery";

const added = (["DeepNight", "Tide", "Parchment", "Outlore"] as const).flatMap((name) =>
  (["dark", "light"] as const).map((scheme) => [name, scheme] as const),
);

// The colors that carry a state.
const stateTokens = [
  "danger",
  "dangerSoft",
  "dangerText",
  "marker",
  "success",
  "successSoft",
  "successText",
  "underway",
  "underwaySoft",
  "underwayText",
  "violet",
  "violetSoft",
  "warning",
  "warningSoft",
  "warningText",
  "yellow",
  "yellowSoft",
] as const satisfies ReadonlyArray<keyof Palette>;
const stateTokenSet: ReadonlySet<string> = new Set(stateTokens);

describe.each(added)("the added %s theme, %s look", (name, scheme) => {
  const palette = galleryThemeOf(name).palettes[scheme];

  it("takes the state colors the app already has, untinted", () => {
    for (const token of stateTokens) expect(palette[token], token).toBe(monoPalettes[scheme][token]);
  });

  // So that the swatches the owner judges are the colors the app draws.
  it("needs none of its own colors moved to be readable", () => {
    const drawn = keepReadable(palette, 4.5, 3).colors;
    const inks = [...textPairs, ...graphicPairs].map(([ink]) => ink);
    for (const token of [...inks, "accent", "onAccent"] as const)
      if (!stateTokenSet.has(token)) expect(drawn[token], token).toBe(palette[token]);
  });
});
