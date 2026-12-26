import type { InboxRow, InboxRowKind, MissionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import type { ChronicleTarget } from "../conversation/chronicleTarget";
import { countedOf } from "../foundation/countLabels";
import type { OutpostListing } from "./questTree";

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

/** What opening an Inbox row can ask of the window. */
export type InboxOpeners = {
  readonly onOpenChannel: (outpost: OutpostListing | null, target: ChronicleTarget | null) => void;
  readonly onOpenMission: (missionId: MissionId, target: ChronicleTarget | null) => void;
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId, target: ChronicleTarget | null) => void;
};

/**
 * Opens the exact quest, errand, or channel an Inbox row names. A channel is named by its Outpost among `outpostsById`,
 * else by the row's own title.
 */
export const openInboxRow = (
  row: InboxRow,
  outpostsById: ReadonlyMap<WorkspaceId, { readonly name: string }>,
  { onOpenChannel, onOpenMission, onOpenThread }: InboxOpeners,
): void => {
  const destination = inboxDestinationOf(row);
  if (destination.kind === "channel") {
    const { outpostId, target } = destination;
    const name = outpostId === null ? null : (outpostsById.get(outpostId)?.name ?? row.title);
    onOpenChannel(outpostId === null || name === null ? null : { id: outpostId, name }, target);
    return;
  }
  if (destination.kind === "quest") onOpenMission(destination.missionId, destination.target);
  else onOpenThread(destination.missionId, destination.threadId, destination.target);
};

/** The name of the Outpost an Inbox row comes from, as the row's context line says it. */
export const inboxOutpostNameOf = (
  row: Pick<InboxRow, "outpostId">,
  outpostsById: ReadonlyMap<WorkspaceId, { readonly name: string }>,
): string => (row.outpostId === null ? "Borderlands" : (outpostsById.get(row.outpostId)?.name ?? "Outpost"));

/** What the phone's Inbox shows: everything, only what needs the owner, or only the unread messages. */
export type InboxFilter = "all" | "needs" | "unread";

/** The sections a filter leaves. */
export const inboxSectionsShownOf = <Row extends Pick<InboxRow, "kind">>(
  rows: ReadonlyArray<Row>,
  filter: InboxFilter,
): ReadonlyArray<InboxSection<Row>> => {
  const sections = inboxSectionsOf(rows);
  if (filter === "all") return sections;
  return sections.filter((section) => section.kind === (filter === "needs" ? "attention" : "unread"));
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

/** What the owner selected in the mailbox: the row's key and the row as it was then, which outlasts its place in the Inbox. */
export type InboxSelection<Row> = { readonly key: string; readonly row: Row };

/** The selection of a row, which the page keeps in place of the row itself. */
export const selectionOf = <Row extends Parameters<typeof inboxRowKeyOf>[0]>(row: Row): InboxSelection<Row> => ({
  key: inboxRowKeyOf(row),
  row,
});

/**
 * The selected row, or null when nothing is selected. While the Inbox still lists it, that is the row to draw, so its
 * count and title stay current: the row of the same key, or for an Unread row the thread's newer one, which has a new
 * key. Once it left the Inbox (read, answered), the row as it was selected stays, because the conversation the owner is
 * reading or answering does not depend on whether it still waits on them.
 */
export const selectedInboxRowOf = <Row extends Parameters<typeof inboxRowKeyOf>[0]>(
  rows: ReadonlyArray<Row>,
  selection: InboxSelection<Row> | null,
): Row | null => {
  if (selection === null) return null;
  const { key, row } = selection;
  return (
    rows.find((each) => inboxRowKeyOf(each) === key) ??
    (row.kind === "Unread" ? rows.find((each) => each.kind === "Unread" && each.threadId === row.threadId) : void 0) ??
    row
  );
};

/** Whether the conversation loaded for a selected row is the row's own, so that showing it is reading it. */
export const isRowConversationShown = (row: Pick<InboxRow, "threadId">, shownThreadId: ThreadId | null): boolean =>
  shownThreadId !== null && shownThreadId === row.threadId;

/** The window width from which the Inbox is a mailbox: room for the list and a conversation beside it. */
const mailboxMinWidth = 1000;

/** Whether the window is wide enough to draw the Inbox as a list with a preview beside it. */
export const isMailboxWidth = (windowWidth: number): boolean => windowWidth >= mailboxMinWidth;
