import { describe, expect, it } from "vitest";
import appJson from "../../app.json" with { type: "json" };
import { outloreFamily, webFontCssOf, webFontFaces } from "../../src/foundation/webFontRules";

describe("registering the Outlore typeface (CHG-1065)", () => {
  it("names every face's file in the browser's CSS", () => {
    for (const { file } of webFontFaces) expect(webFontCssOf(webFontFaces)).toContain(`url("/fonts/${file}")`);
  });

  it("builds the Android app with the same family and faces", () => {
    const plugin = appJson.expo.plugins.find((entry) => Array.isArray(entry) && entry[0] === "expo-font");
    const fontDefinitions = webFontFaces.map(({ file, style, weight }) => ({
      path: `./public/fonts/${file}`,
      style,
      weight,
    }));
    expect(plugin).toEqual(["expo-font", { android: { fonts: [{ fontDefinitions, fontFamily: outloreFamily }] } }]);
  });
});
