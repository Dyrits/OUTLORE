import { describe, expect, it } from "vitest";
import { withTypeface } from "../../src/foundation/typeface";

describe("giving a style sheet a theme's typeface (CHG-1065)", () => {
  it("fills it in where text is sized, and leaves a named one and a box alone", () => {
    const sheet = { box: { padding: 4 }, code: { fontFamily: "mono", fontSize: 12 }, title: { fontSize: 20 } };
    expect(withTypeface(sheet, "Own")).toEqual({
      box: { padding: 4 },
      code: { fontFamily: "mono", fontSize: 12 },
      title: { fontFamily: "Own", fontSize: 20 },
    });
  });
});
