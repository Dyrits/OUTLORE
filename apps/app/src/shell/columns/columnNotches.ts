// Which notches stand on each edge of the shown columns (task 61): the away columns before one on its left edge, and what
// hangs from the last one on its right edge. The rules are the specification's "Fold and notches" (CHG-0955, CHG-0957);
// the columns do not draw them yet.

import type { MissionState, ThreadState } from "@outlore/contracts";
import { outpostMarkOf } from "../../foundation/outpostMark";
import { childPartsOf, notchWidth, straddleReachOf } from "../paneNotches";
import type { NotchPart } from "../paneStrip";
import { childStatusOf } from "./childStatus";
import type { ColumnKind } from "./columnPlan";

/** The columns from the left, which says where an away column's notch stands. */
const columnOrder = ["channel", "quest", "errand"] as const satisfies ReadonlyArray<ColumnKind>;

/** What the notches are made of: the plan's answer for one window, and the open Outpost with what hangs from it. */
export type ColumnNotchesInput = {
  /** The plan's columns that are on but away, in any order: folded, given way, or hidden by an expanded column. */
  readonly away: ReadonlyArray<ColumnKind>;
  /** The open quest's errands, each by the state it shows. */
  readonly errands: ReadonlyArray<{ readonly isArchived?: boolean | undefined; readonly state: ThreadState }>;
  /** The plan's gap between two columns; 0 in the Flat layout. */
  readonly gap: number;
  /** Opens the open quest's errand list. */
  readonly onErrandList: () => void;
  /** Starts a quest and opens it. */
  readonly onNewQuest: () => void;
  /** Opens the Outpost's quest list. */
  readonly onQuestList: () => void;
  /** Brings an away column back. */
  readonly onReveal: (kind: ColumnKind) => void;
  /** The Outpost of the channel: the Borderlands when it has no id. */
  readonly outpost: { readonly id: string | null; readonly name: string };
  /** The quest open in the quest column, or null while the panel is on its list. */
  readonly quest: { readonly isRitual: boolean; readonly state: MissionState; readonly title: string } | null;
  /** The Outpost's quests, each by its state. */
  readonly quests: ReadonlyArray<{ readonly isArchived?: boolean | undefined; readonly state: MissionState }>;
  /** The plan's columns, from the left. */
  readonly shown: ReadonlyArray<ColumnKind>;
};

/** The notches on one shown column's edges, and the room its content leaves for them. */
export type ColumnNotches = {
  /** Whether the left notches sit across the line to the column before, which only a column with one before it does. */
  readonly isStraddling: boolean;
  /** The away columns before this one, from the left. Each brings its column back. */
  readonly left: ReadonlyArray<NotchPart>;
  /** The room the column leaves on the left, so that its notches cover none of its content. */
  readonly paddingLeft: number;
  /** The room the column leaves on the right: for its own notches, or for the next column's notch across the line. */
  readonly paddingRight: number;
  /** What hangs from this column, on the last shown column only. */
  readonly right: ReadonlyArray<NotchPart>;
};

/** A column that is not shown has no edge for notches, and leaves no room for them. */
const noNotches: ColumnNotches = { isStraddling: false, left: [], paddingLeft: 0, paddingRight: 0, right: [] };

/**
 * Says for each shown column which notches stand on its left and right edge and what each does: the away columns before
 * it on its left, each bringing its column back, and on the last shown column what hangs from it.
 */
export function columnNotchesOf(input: ColumnNotchesInput): (kind: ColumnKind) => ColumnNotches {
  const { away, errands, gap, onErrandList, onNewQuest, onQuestList, onReveal, outpost, quest, quests, shown } = input;
  // The notch an away column leaves on the next shown column. The errand column is the last one, so it never leaves one.
  const notchOf = {
    channel: {
      id: "column-notch-channel",
      kind: outpost.id === null ? "borderlands" : "outpost",
      onReveal: () => onReveal("channel"),
      state: outpostMarkOf(quests.map(({ state }) => state)),
      title: outpost.name,
    },
    errand: null,
    quest:
      quest === null
        ? {
            id: "column-notch-quest",
            kind: "list",
            listOf: "quest",
            onReveal: () => onReveal("quest"),
            state: childStatusOf(quests),
            title: "Quests",
          }
        : {
            id: "column-notch-quest",
            kind: quest.isRitual ? "ritual" : "quest",
            onReveal: () => onReveal("quest"),
            state: quest.state,
            title: quest.title,
          },
  } satisfies Record<ColumnKind, NotchPart | null>;
  /** The away columns between the column before and this one, from the left. */
  const leftOf = (kind: ColumnKind, previous: ColumnKind | undefined): ReadonlyArray<NotchPart> =>
    columnOrder
      .filter((column) => {
        const rank = columnOrder.indexOf(column);
        return (
          away.includes(column) &&
          rank < columnOrder.indexOf(kind) &&
          (previous === undefined || rank > columnOrder.indexOf(previous))
        );
      })
      .map((column) => notchOf[column])
      .filter((part) => part !== null);
  /** What hangs from the last shown column: the channel's quests, or an open quest's errands. */
  const rightOf = (kind: ColumnKind): ReadonlyArray<NotchPart> => {
    const parts = {
      channel: () => childPartsOf("quest", childStatusOf(quests), onNewQuest, onQuestList),
      errand: () => [],
      quest: () => (quest === null ? [] : childPartsOf("errand", childStatusOf(errands), null, onErrandList)),
    } satisfies Record<ColumnKind, () => ReadonlyArray<NotchPart>>;
    return parts[kind]();
  };
  return (kind: ColumnKind): ColumnNotches => {
    const index = shown.indexOf(kind);
    // A column that is not shown has no edge to stand notches on.
    if (index < 0) return noNotches;
    const left = leftOf(kind, shown[index - 1]);
    const isLast = index === shown.length - 1;
    const right = isLast ? rightOf(kind) : [];
    // A notch on the left edge of a column with a shown column before it sits across the line between the two.
    const isStraddling = left.length > 0 && index > 0;
    const nextStraddles = !isLast && leftOf(shown[index + 1], kind).length > 0;
    return {
      isStraddling,
      left,
      paddingLeft: left.length === 0 ? 0 : isStraddling ? straddleReachOf(gap) : notchWidth,
      paddingRight: right.length > 0 ? notchWidth : nextStraddles ? straddleReachOf(gap) : 0,
      right,
    };
  };
}
