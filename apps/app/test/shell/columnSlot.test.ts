import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { frameRolesOf } from "../../src/foundation/frameRoles";
import { palettes } from "../../src/foundation/palettes";
import { ColumnSlot, type ColumnSlotProps } from "../../src/shell/columns/columnSlot";
import { markupOf } from "../fixtures/renderedButtons";

const slotMarkupOf = (isStraddling: boolean): string => {
  const props: ColumnSlotProps = {
    children: null,
    frame: frameRolesOf(null, palettes.one.light),
    gap: 0,
    isLastShown: true,
    kind: "errand",
    notches: { isStraddling, left: [], paddingLeft: 0, paddingRight: 0, right: [] },
    planned: { kind: "errand", width: 400 },
  };
  return markupOf(createElement(ColumnSlot, props));
};

/** The inline style of the slot, the first element drawn. */
const slotStyleOf = (markup: string): string => /^<div[^>]*?style="([^"]*)"/.exec(markup)?.[1] ?? "";

describe("stacking a column's slot under the resizer strips", () => {
  // The web makes every view a stacking context, so a notch's own order counts against the strips only while its slot
  // is none. A layout in a browser proves the hit itself; this pins what it rests on.
  it("keeps a slot with a straddling notch from trapping it beneath the strip", () => {
    expect(slotStyleOf(slotMarkupOf(true))).toContain("z-index:auto");
  });

  it("leaves a slot without one as every view stands", () => {
    expect(slotStyleOf(slotMarkupOf(false))).not.toContain("z-index");
  });
});
