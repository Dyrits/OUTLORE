import type { NotchPart } from "./paneStrip";

/** Width reserved for a full notch. */
export const notchWidth = 26;

/**
 * How far a notch that straddles the line between two columns reaches into each of them. The Islands layout has a `gap`
 * between the columns where the line was, which holds part of the notch.
 */
export const straddleReachOf = (gap: number): number => Math.max(0, (notchWidth - gap) / 2);

/** The create and browse controls for the children of an open pane. */
export function childPartsOf(
  kind: "quest" | "errand",
  state: NotchPart["state"],
  start: (() => void) | null,
  openList: () => void,
): ReadonlyArray<NotchPart> {
  const list: NotchPart = {
    id: `list:${kind}s`,
    kind: "list",
    listOf: kind,
    onReveal: openList,
    state,
    title: kind === "quest" ? "Quests" : "Errands",
  };
  return start === null
    ? [list]
    : [{ id: `new:${kind}`, isNew: true, kind, onReveal: start, state: null, title: `New ${kind}` }, list];
}
