import { describe, expect, it } from "vitest";
import { palettes } from "../../src/foundation/palettes";
import { harnessColorOf } from "../../src/usage/usageColors";

describe("a harness's color in the usage graph", () => {
  it("tells Antigravity from Devin and from turns that recorded no harness", () => {
    for (const colors of [palettes.neutral.light, palettes.neutral.dark]) {
      const antigravity = harnessColorOf("antigravity", colors);
      expect(antigravity).not.toBe(harnessColorOf("devin", colors));
      expect(antigravity).not.toBe(harnessColorOf(null, colors));
    }
  });
});
