import type { WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { outpostPinLabelOf, pinOutpostRequestOf } from "../../src/shell/realmSidebar/outpostPinRules";

const outpostId = "outpost-1" as WorkspaceId;

describe("pinning an Outpost", () => {
  it("asks to pin an Outpost that is not pinned and to unpin one that is", () => {
    expect(pinOutpostRequestOf(outpostId, true)).toEqual({ _tag: "PinOutpost", isPinned: true, outpostId });
    expect(pinOutpostRequestOf(outpostId, false)).toEqual({ _tag: "PinOutpost", isPinned: false, outpostId });
  });

  it("labels the button after the action it offers and the Outpost it acts on", () => {
    expect(outpostPinLabelOf("Atlas", false)).toBe("Pin Atlas");
    expect(outpostPinLabelOf("Atlas", true)).toBe("Unpin Atlas");
  });
});
