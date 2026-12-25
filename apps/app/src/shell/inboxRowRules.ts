import type { InboxRow, InboxRowKind, InboxTargetKind } from "@outlore/contracts";

/** The mark before an Inbox row: the failed cross or the attention diamond for what needs the owner, a dot for unread. */
export type InboxMark = "Attention" | "Failed" | "unread";

const rowMarks = {
  BudgetHold: "Attention",
  ChatterHold: "Attention",
  Failure: "Failed",
  MissingFolder: "Failed",
  Question: "Attention",
  Suggestion: "Attention",
  Unread: "unread",
} as const satisfies Record<InboxRowKind, InboxMark>;

/** The mark an Inbox row of this kind carries. */
export const inboxMarkOf = (kind: InboxRowKind): InboxMark => rowMarks[kind];

const openLabels = {
  Channel: "Open Outpost",
  Errand: "Open errand",
  Quest: "Open quest",
} as const satisfies Record<InboxTargetKind, string>;

/** What the button that leaves the preview for the row's own place says. The Borderlands channel is no Outpost's. */
export const openRowLabelOf = (row: Pick<InboxRow, "outpostId" | "targetKind">): string =>
  row.targetKind === "Channel" && row.outpostId === null ? "Open Borderlands" : openLabels[row.targetKind];

/** A row's words as one plain line, its common Markdown marks removed; null when the row carries none. */
export const inboxPreviewLineOf = (row: Pick<InboxRow, "preview">): string | null => {
  const line = (row.preview ?? "")
    // A code fence's own line, with the language it may name. Backticks inside a sentence are only marks, below.
    .replace(/^\s{0,3}```[^`\n]*$/gm, " ")
    // A link or an image reads as its own words.
    .replace(/!?\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, "$1")
    // The marks that open a heading, a quote or a list line. A year before a full stop is not a list's number.
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d{1,3}\.)\s+/gm, "")
    .replace(/\*\*|~~|`/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return line === "" ? null : line;
};
