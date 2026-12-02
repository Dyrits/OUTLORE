import type { NotchPart } from "./paneStrip";

/** Width reserved for a full notch. */
export const notchWidth = 26;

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
