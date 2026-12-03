import { describe, expect, it } from "vitest";
import { layoutOf, leafOf } from "../../src/shell/arrangement";
import { openPane, splitDown } from "../../src/shell/arrangement/arrangement";
import { channelId } from "../../src/shell/arrangement/paneIds";
import { notchesWithChannelOf, paneControlsOf, rowEndPaneIdsOf } from "../../src/shell/paneMarks";

const shared = { hasClosedPanes: false, hasMultiplePanes: false, hasQuest: true, pinLabel: "Pin" as const, slots: [] };

describe("offering a split in a pane's header", () => {
  it("offers both while the tree has room", () => {
    expect(paneControlsOf("quest", { ...shared, arrangement: leafOf("quest"), canStartErrand: true })).toMatchObject({
      canSplitDown: true,
      canSplitRight: true,
    });
  });

  it("offers no split across a fifth column, and none on a quest that takes no errand", () => {
    const wide = openPane(openPane(openPane(leafOf("quest"), "quest", "a"), "a", "b"), "b", "c");
    expect(paneControlsOf("quest", { ...shared, arrangement: wide, canStartErrand: true })).toMatchObject({
      canSplitDown: true,
      canSplitRight: false,
    });
    expect(paneControlsOf("quest", { ...shared, arrangement: leafOf("quest"), canStartErrand: false })).toMatchObject({
      canSplitDown: false,
      canSplitRight: false,
    });
  });
});

describe("keeping the channel one press away", () => {
  const folded = [{ anchorPaneId: "quest", paneIds: ["errand"], side: "right" as const }];

  it("puts its notch on the first pane's left edge while the tree leaves it out", () => {
    expect(notchesWithChannelOf(folded, { firstShownPaneId: "quest", isChannelAway: true })).toEqual([
      { anchorPaneId: "quest", paneIds: [channelId], side: "left" },
      ...folded,
    ]);
  });

  it("adds nothing while the channel is in the tree or no pane is shown", () => {
    expect(notchesWithChannelOf(folded, { firstShownPaneId: "quest", isChannelAway: false })).toBe(folded);
    expect(notchesWithChannelOf(folded, { firstShownPaneId: undefined, isChannelAway: true })).toBe(folded);
  });
});

describe("placing the controls that open a pane's children", () => {
  const endsOf = (tree: Parameters<typeof layoutOf>[0]) => [
    ...rowEndPaneIdsOf(layoutOf(tree, [], { height: 800, width: 4001 }).slots),
  ];

  it("takes the last pane of a row", () => {
    expect(endsOf(openPane(leafOf("quest"), "quest", "errand"))).toEqual(["errand"]);
  });

  it("takes the pane that ends each row", () => {
    expect(endsOf(splitDown(leafOf("quest"), "quest", "errand"))).toEqual(["quest", "errand"]);
    const threeColumns = openPane(openPane(leafOf("channel"), "channel", "quest"), "quest", "errand");
    expect(endsOf(splitDown(threeColumns, "errand", "below"))).toEqual(["errand", "below"]);
  });

  it("takes none while no pane is shown", () => {
    expect([...rowEndPaneIdsOf([])]).toEqual([]);
  });
});
