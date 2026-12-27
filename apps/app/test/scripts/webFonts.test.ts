import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { webFontFaces } from "../../src/foundation/webFontRules";

describe("shipping the Outlore typeface (CHG-1065)", () => {
  it("has a file for every face it registers", () => {
    for (const { file } of webFontFaces)
      expect(existsSync(join(__dirname, "../../public/fonts", file)), file).toBe(true);
  });
});
