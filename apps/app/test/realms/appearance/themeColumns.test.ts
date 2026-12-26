import { describe, expect, it } from "vitest";
import { themeColumnsOf } from "../../../src/realms/appearance/themeColumns";

describe("laying out the theme gallery", () => {
  it("fits as many tiles as keep their width, from two to five", () => {
    expect([null, 200, 340, 376, 450, 760, 1400].map(themeColumnsOf)).toEqual([5, 2, 3, 3, 4, 5, 5]);
  });
});
