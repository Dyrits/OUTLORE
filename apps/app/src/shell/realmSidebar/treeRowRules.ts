import type { MissionState } from "@outlore/contracts";
import { shortAgoOf } from "../../foundation/formatting";

/** The sizes of the three kinds of row in the sidebar's tree. */
export type TreeDensity = "errand" | "heading" | "quest";

/** What differs between the kinds of tree row, so the one row component can draw each of them. */
export type TreeMetrics = {
  /** The gap between the parts of the row. */
  readonly gap: number;
  /** The fold place's height and width. */
  readonly foldSize: { readonly height: number; readonly width: number };
  readonly isTitleStrong: boolean;
  readonly minHeight: number;
  readonly paddingHorizontal: number;
  /** The title's size and color, named as the theme names them. */
  readonly titleColor: "text" | "textSecondary";
  readonly titleSize: "sm" | "xs";
};

const metricsByDensity: Readonly<Record<TreeDensity, TreeMetrics>> = {
  errand: {
    foldSize: { height: 20, width: 18 },
    gap: 6,
    isTitleStrong: false,
    minHeight: 26,
    paddingHorizontal: 8,
    titleColor: "textSecondary",
    titleSize: "xs",
  },
  heading: {
    foldSize: { height: 22, width: 20 },
    gap: 4,
    isTitleStrong: true,
    minHeight: 30,
    paddingHorizontal: 6,
    titleColor: "text",
    titleSize: "sm",
  },
  quest: {
    foldSize: { height: 20, width: 18 },
    gap: 4,
    isTitleStrong: false,
    minHeight: 28,
    paddingHorizontal: 6,
    titleColor: "text",
    titleSize: "sm",
  },
};

/** The sizes a tree row of this kind is drawn with, closer where the owner chose compact rows. */
export const treeMetricsOf = (density: TreeDensity, isCompact = false): TreeMetrics => {
  const metrics = metricsByDensity[density];
  return isCompact ? { ...metrics, minHeight: metrics.minHeight - 4 } : metrics;
};

/** The accessible name of a fold button: what pressing it does to what it folds. */
export const foldLabelOf = (isOpen: boolean, name: string): string => `${isOpen ? "Collapse" : "Expand"} ${name}`;

/** The mark a fold place shows: down while the group is open, right while it is folded. */
export const foldMarkOf = (isOpen: boolean): string => (isOpen ? "▾" : "▸");

/** What a quest row says at its end: that it waits on the owner, or how long ago it last moved. */
export const questNoteOf = (state: MissionState, lastActivityAt: number, now: number): string =>
  state === "Attention" ? "needs you" : shortAgoOf(lastActivityAt, now);
