import { describe, expect, it } from "vitest";
import { themeOf, themes } from "../../src/foundation/themeRules";

describe("themeOf", () => {
  it("reads every Classic theme slug", () => {
    expect(themeOf("iskios")).toBe("iskios");
    expect(themeOf("one")).toBe("one");
    expect(themeOf("mono")).toBe("mono");
    expect(themeOf("catppuccin")).toBe("catppuccin");
    expect(themeOf("rose-pine")).toBe("rose-pine");
    expect(themeOf("flexoki")).toBe("flexoki");
    expect(themeOf("tokyo-night")).toBe("tokyo-night");
  });

  it("maps former Slate and Islands themes to One", () => {
    expect(themeOf("slate")).toBe("one");
    expect(themeOf("islands")).toBe("one");
  });

  it("is One when nothing or something unknown is stored", () => {
    expect(themeOf(null)).toBe("one");
    expect(themeOf("sepia")).toBe("one");
    // Gild was removed (CHG-0449); a saved selection of it opens in One.
    expect(themeOf("gild")).toBe("one");
  });

  it("offers every ready-made theme in order", () => {
    expect(themes).toEqual([
      "outlore",
      "one",
      "iskios",
      "mono",
      "catppuccin",
      "rose-pine",
      "flexoki",
      "tokyo-night",
      "deep-night",
      "tide",
      "parchment",
    ]);
  });
});
