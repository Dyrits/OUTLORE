import type { InboxRow, InboxRowKind, MissionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import type { ChronicleTarget } from "../conversation/chronicleTarget";
import { countedOf } from "../foundation/countLabels";

const staticLabels = {
  BudgetHold: "Budget reached",
  ChatterHold: "Paused",
  Failure: "Failed",
  MissingFolder: "Folder missing",
  Question: "Asks you",
  Suggestion: "Asks where this goes",
} as const satisfies Record<Exclude<InboxRowKind, "Unread">, string>;

/** The short phrase explaining why an Inbox row is waiting on the owner (task 24). */
export const inboxLabelOf = (row: Pick<InboxRow, "count" | "kind">): string =>
  row.kind === "Unread" ? `${row.count} new` : staticLabels[row.kind];

/** The scroll target handed to `ChronicleTargetContext` when opening an Inbox row, or null when none applies. */
export const inboxTargetOf = (row: Pick<InboxRow, "messageId" | "questionId" | "threadId">): ChronicleTarget | null =>
  row.messageId !== null || row.questionId !== null
    ? { messageId: row.messageId, questionId: row.questionId, threadId: row.threadId, waitingAt: null }
    : null;

/** What opening one Inbox row navigates to: a channel, a quest, or an errand. */
export type InboxDestination =
  | { readonly kind: "channel"; readonly outpostId: WorkspaceId | null; readonly target: ChronicleTarget | null }
  | { readonly kind: "quest"; readonly missionId: MissionId; readonly target: ChronicleTarget | null }
  | {
      readonly kind: "errand";
      readonly missionId: MissionId;
      readonly target: ChronicleTarget | null;
      readonly threadId: ThreadId;
    };

/** The visual urgency tone of an Inbox row: danger for failures, warning for what waits on an answer or a hold. */
export type InboxTone = "accent" | "danger" | "warning";

const rowTones = {
  BudgetHold: "warning",
  ChatterHold: "warning",
  Failure: "danger",
  MissingFolder: "danger",
  Question: "warning",
  Suggestion: "warning",
  Unread: "accent",
} as const satisfies Record<InboxRowKind, InboxTone>;

/** Returns the semantic tone for an Inbox row kind. */
export const inboxToneOf = (kind: InboxRowKind): InboxTone => rowTones[kind];

/** A titled group of Inbox rows: what needs the owner apart from unread messages. */
export type InboxSection<Row> = {
  readonly kind: "attention" | "unread";
  readonly rows: ReadonlyArray<Row>;
  readonly title: string;
};

/** Splits Inbox rows into Needs you and Unread sections, preserving each group's order and omitting empty groups. */
export const inboxSectionsOf = <Row extends Pick<InboxRow, "kind">>(
  rows: ReadonlyArray<Row>,
): ReadonlyArray<InboxSection<Row>> => {
  const sections: ReadonlyArray<InboxSection<Row>> = [
    { kind: "attention", rows: rows.filter((row) => row.kind !== "Unread"), title: "Needs you" },
    { kind: "unread", rows: rows.filter((row) => row.kind === "Unread"), title: "Unread" },
  ];
  return sections.filter((section) => section.rows.length > 0);
};

/** Returns the quiet context line beneath an Inbox row's title without repeating a channel's own name. */
export const inboxSubtitleOf = (row: Pick<InboxRow, "targetKind">, outpostName: string): string => {
  const subtitles = {
    Channel: "Channel",
    Errand: `Errand in ${outpostName}`,
    Quest: outpostName,
  } satisfies Record<InboxRow["targetKind"], string>;
  return subtitles[row.targetKind];
};

const summaryOfSection = {
  attention: (count: number) => `${count} ${count === 1 ? "needs" : "need"} you`,
  unread: (count: number) => countedOf(count, "unread conversation"),
} satisfies Record<InboxSection<InboxRow>["kind"], (count: number) => string>;

/** Summarizes the Inbox in plain words for its header, or null when nothing is in it. */
export const inboxSummaryOf = (rows: ReadonlyArray<Pick<InboxRow, "kind">>): string | null => {
  const parts = inboxSectionsOf(rows).map((section) => summaryOfSection[section.kind](section.rows.length));
  return parts.length === 0 ? null : parts.join(", ");
};

/**
 * Resolves where clicking an Inbox row goes directly from its `targetKind` (channel, quest, or errand),
 * so Rituals, Ritual runs, and channels route accurately without depending on `ListMissions`.
 */
export const inboxDestinationOf = (row: InboxRow): InboxDestination => {
  const target = inboxTargetOf(row);
  if (row.targetKind === "Channel") return { kind: "channel", outpostId: row.outpostId, target };
  if (row.targetKind === "Quest") return { kind: "quest", missionId: row.missionId, target };
  return { kind: "errand", missionId: row.missionId, target, threadId: row.threadId };
};

/** What one Inbox row is called in a list and a selection: its kind, its thread, and the one thing it asks or reports. */
export const inboxRowKeyOf = (row: Pick<InboxRow, "kind" | "messageId" | "questionId" | "suggestionId" | "threadId">) =>
  `${row.kind}:${row.threadId}:${row.questionId ?? row.suggestionId ?? row.messageId ?? ""}`;

/** The selected row, or null when nothing is selected or the row left the Inbox (answered, or read). */
export const selectedInboxRowOf = <Row extends Parameters<typeof inboxRowKeyOf>[0]>(
  rows: ReadonlyArray<Row>,
  key: string | null,
): Row | null => (key === null ? null : (rows.find((row) => inboxRowKeyOf(row) === key) ?? null));

/** The window width from which the Inbox is a mailbox: room for the list and a conversation beside it. */
const mailboxMinWidth = 1000;

/** Whether the window is wide enough to draw the Inbox as a list with a preview beside it. */
export const isMailboxWidth = (windowWidth: number): boolean => windowWidth >= mailboxMinWidth;
