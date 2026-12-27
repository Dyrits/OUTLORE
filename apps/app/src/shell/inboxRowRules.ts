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

// A fenced block without its fence lines, one the preview cuts short running to its end; or a span between backticks.
const codePattern = /^\s{0,3}```[^`\n]*$\n?([\s\S]*?)(?:^\s{0,3}```\s*$|(?![\s\S]))|(`+)([^`\n]+?)\2/gm;

/** A row's words as one plain line, its common Markdown marks removed and its code left as written; null when none. */
export const inboxPreviewLineOf = (row: Pick<InboxRow, "preview">): string | null => {
  // Code is set aside while the marks are removed: an asterisk or a number at a line's start is part of it.
  const code: string[] = [];
  const line = (row.preview ?? "")
    .replace(codePattern, (_match, block: string | undefined, _ticks, span: string | undefined) => {
      code.push(block ?? span ?? "");
      return `\uE000${code.length - 1}\uE000`;
    })
    // A link or an image reads as its own words.
    .replace(/!?\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, "$1")
    // The marks that open a heading, a quote or a list line. A year before a full stop is not a list's number.
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d{1,3}\.)\s+/gm, "")
    .replace(/\*\*|~~|`/g, "")
    .replace(/\uE000(\d+)\uE000/g, (_match, index) => code[Number(index)] ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return line === "" ? null : line;
};
