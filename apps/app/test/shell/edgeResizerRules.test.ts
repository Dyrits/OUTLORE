import { describe, expect, it } from "vitest";
import { islandGaps } from "../../src/foundation/islandsRules";
import { edgeResizerStripOf } from "../../src/shell/edgeResizerRules";

describe("placing a pane's resize strip", () => {
  it("centers an 8 px strip on the edge when panels touch with no gap", () => {
    expect(edgeResizerStripOf({ side: "end", width: 240 })).toEqual({ left: 236, width: 8 });
    expect(edgeResizerStripOf({ side: "start", width: 380 })).toEqual({ left: -4, width: 8 });
  });

  it("spans every Islands gap and overhangs both borders on the end edge", () => {
    expect(edgeResizerStripOf({ gap: 8, side: "end", width: 240 })).toEqual({ left: 236, width: 16 });
    for (const gap of islandGaps) {
      const strip = edgeResizerStripOf({ gap, side: "end", width: 240 });
      expect(strip).toEqual({ left: 236, width: gap + 8 });
      expect(strip.left + strip.width).toBe(240 + gap + 4);
    }
  });

  it("spans every Islands gap and overhangs both borders on the start edge", () => {
    expect(edgeResizerStripOf({ gap: 14, side: "start", width: 420 })).toEqual({ left: -18, width: 22 });
    for (const gap of islandGaps) {
      const strip = edgeResizerStripOf({ gap, side: "start", width: 420 });
      expect(strip).toEqual({ left: -gap - 4, width: gap + 8 });
      expect(strip.left + strip.width).toBe(4);
    }
  });
});
