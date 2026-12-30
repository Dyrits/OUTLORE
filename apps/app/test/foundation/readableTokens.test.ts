import { describe, expect, it } from "vitest";
import { palettes } from "../../src/foundation/palettes";
import { keepReadable } from "../../src/foundation/readableTokens";

describe("keeping a palette readable", () => {
  it("reports no pair for a palette whose floors every ink reaches", () => {
    const { colors, unreadable } = keepReadable(palettes.one.light, 4.5, 3);
    expect(unreadable).toEqual([]);
    expect(colors.accentSoft).toBe(palettes.one.light.accentSoft);
  });

  it("fails the pair whose floor no color reaches, not even white or black", () => {
    // #777777's best contrast is black's 4.69:1, under increased contrast's text floor of 7, so the ink keeps the endpoint and the pass reports the pair.
    const { colors, unreadable } = keepReadable({ ...palettes.one.light, accentSoft: "#777777" }, 7, 4.5);
    const pair = unreadable.find(({ ink }) => ink === "text");
    expect(pair?.surfaces).toContain("accentSoft");
    expect(colors.text).toBe("#000000");
    expect(unreadable.some(({ ink }) => ink === "textMuted")).toBe(true);
    expect(unreadable.some(({ ink }) => ink === "accentText")).toBe(true);
  });

  it("keeps the pair off the report when a color in the direction reaches the floor", () => {
    const { unreadable } = keepReadable({ ...palettes.one.light, accentSoft: "#777777" }, 4.5, 3);
    expect(unreadable).toEqual([]);
  });

  it("leaves a faint outline as the theme drew it, and holds it to the floor when asked to", () => {
    const faint = { ...palettes.one.light, edge: "#eeeeee" };
    expect(keepReadable(faint, 4.5, 3).colors.edge).toBe("#eeeeee");
    expect(keepReadable(faint, 4.5, 3, true).colors.edge).not.toBe("#eeeeee");
  });
});
