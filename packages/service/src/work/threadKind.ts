import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { isNotBeingDeletedOf, isQuestKindOf, isRitualRunOf } from "../quests/index.ts";
import type { ThreadToolName } from "./threadTools.ts";

// One module owns the thread kinds and what each kind may do: its listed and callable tools, starting instructions and
// journal, budget stop, and turn end (ADR 0005). A thread's kind never changes after creation, so its tool listing
// stays stable across turns for the prompt cache.

/** What kind of thread a row in `threads` is: decides its tools, starting context, budget stop, and turn end. */
export type ThreadKind = "chronicler" | "channel" | "quest" | "errand" | "aside" | "companion" | "ritualRun";

/** Every thread kind, in fixed order for table checks and summaries. */
export const threadKinds = [
  "chronicler",
  "channel",
  "quest",
  "errand",
  "aside",
  "companion",
  "ritualRun",
] as const satisfies ReadonlyArray<ThreadKind>;

/** The stored flags that identify a thread's kind, which never change after the thread is created. */
export type ThreadKindFlags = {
  readonly hasParent: boolean;
  readonly isAside: boolean;
  readonly isChannel: boolean;
  readonly isChronicler: boolean;
  readonly isCompanion: boolean;
  readonly isRitualRun: boolean;
};

/** What one thread kind gets for its starting context, tool scope, budget stop, and turn end. */
export type ThreadKindRules = {
  /** How a reached budget stops this kind: refuse the Companion's exchanges, or hold the thread. */
  readonly budgetStop: "holdThread" | "refuseExchanges";
  /** Whether the turn note opens with the thread's position and naming line. */
  readonly hasPositionLine: boolean;
  /** Which instruction block the thread starts from. */
  readonly instructions: "channel" | "chronicler" | "companion" | "thread";
  /** Whether the thread belongs to Chronicler (global or a channel). */
  readonly isChronicler: boolean;
  /** Which journal or overview block the thread starts from. */
  readonly journal: "briefingOnly" | "chronicler" | "full" | "none";
  /** Whether a thread still carrying its default title is nudged to call `set_mission_title`. */
  readonly naming: "errand" | "none" | "quest";
  /** When non-null, the only tools this kind may list or call; every other tool is refused with `onlyToolsRefusal`. */
  readonly onlyTools: ReadonlySet<string> | null;
  readonly onlyToolsRefusal: string | null;
  /** Extra work when a turn ends or fails: copy Companion answers, finish or fall back a Ritual run, or nothing. */
  readonly turnEnd: "answerExchanges" | "finishRitualRun" | "none";
};

/** The only thread tools a Companion answering a mention may list or call: the two that ask the owner. */
const companionTools: ReadonlySet<string> = new Set([
  "answer_prompt",
  "request_approval",
] satisfies ReadonlyArray<ThreadToolName>);

const companionRefusal = "A Companion answering a mention has no Outlore tools beyond asking the owner.";

/** Every rule that varies by thread kind, one row per kind. */
export const threadKindRules = {
  aside: {
    budgetStop: "holdThread",
    hasPositionLine: true,
    instructions: "thread",
    isChronicler: false,
    journal: "briefingOnly",
    naming: "none",
    onlyTools: null,
    onlyToolsRefusal: null,
    turnEnd: "none",
  },
  channel: {
    budgetStop: "holdThread",
    hasPositionLine: true,
    instructions: "channel",
    isChronicler: true,
    journal: "chronicler",
    naming: "none",
    onlyTools: null,
    onlyToolsRefusal: null,
    turnEnd: "none",
  },
  chronicler: {
    budgetStop: "holdThread",
    hasPositionLine: true,
    instructions: "chronicler",
    isChronicler: true,
    journal: "chronicler",
    naming: "none",
    onlyTools: null,
    onlyToolsRefusal: null,
    turnEnd: "none",
  },
  companion: {
    budgetStop: "refuseExchanges",
    hasPositionLine: false,
    instructions: "companion",
    isChronicler: false,
    journal: "none",
    naming: "none",
    onlyTools: companionTools,
    onlyToolsRefusal: companionRefusal,
    turnEnd: "answerExchanges",
  },
  errand: {
    budgetStop: "holdThread",
    hasPositionLine: true,
    instructions: "thread",
    isChronicler: false,
    journal: "full",
    naming: "errand",
    onlyTools: null,
    onlyToolsRefusal: null,
    turnEnd: "none",
  },
  quest: {
    budgetStop: "holdThread",
    hasPositionLine: true,
    instructions: "thread",
    isChronicler: false,
    journal: "full",
    naming: "quest",
    onlyTools: null,
    onlyToolsRefusal: null,
    turnEnd: "none",
  },
  ritualRun: {
    budgetStop: "holdThread",
    hasPositionLine: true,
    instructions: "thread",
    isChronicler: false,
    journal: "full",
    naming: "none",
    onlyTools: null,
    onlyToolsRefusal: null,
    turnEnd: "finishRitualRun",
  },
} as const satisfies Record<ThreadKind, ThreadKindRules>;

type ToolRestriction = {
  readonly allowed: ReadonlySet<ThreadKind>;
  readonly refusal: string;
};

const channelOnlyKinds: ReadonlySet<ThreadKind> = new Set(["channel"]);
const chroniclerKinds: ReadonlySet<ThreadKind> = new Set(["chronicler", "channel"]);
const structuralKinds: ReadonlySet<ThreadKind> = new Set(["chronicler", "channel", "ritualRun"]);
const threadOpeningKinds: ReadonlySet<ThreadKind> = new Set(["quest", "errand", "aside", "ritualRun"]);
const journalWritingKinds: ReadonlySet<ThreadKind> = new Set(["chronicler", "channel", "quest", "errand", "ritualRun"]);

/** Thread tools restricted to a subset of kinds, with the refusal returned to any other kind. */
const restrictedTools: ReadonlyMap<string, ToolRestriction> = new Map(
  Object.entries({
    act_on_mission: { allowed: structuralKinds, refusal: "Only the assistant acts on quests." },
    change_setting: { allowed: structuralKinds, refusal: "Only the assistant changes the settings here." },
    create_outpost: { allowed: chroniclerKinds, refusal: "Only the assistant makes outposts here." },
    forward_message: {
      allowed: channelOnlyKinds,
      refusal: "Only an Outpost or Borderlands channel forwards owner messages to quests.",
    },
    open_thread: {
      allowed: threadOpeningKinds,
      refusal: "Not opened: the assistant opens no threads. Propose a quest, or continue one, with suggest_mission.",
    },
    read_app_guide: { allowed: chroniclerKinds, refusal: "Only the assistant reads the app guide here." },
    read_control_history: { allowed: chroniclerKinds, refusal: "Only the assistant reads this." },
    read_settings: { allowed: chroniclerKinds, refusal: "Only the assistant reads the settings here." },
    rename_outpost: { allowed: chroniclerKinds, refusal: "Only the assistant renames outposts here." },
    update_journal: {
      allowed: journalWritingKinds,
      refusal:
        "Not recorded: an aside does not update the journal. Send your parent a thread message with what is relevant; it decides what to record.",
    },
  } satisfies Partial<Record<ThreadToolName, ToolRestriction>>),
);

/** Derives a thread's kind from its stored flags. */
export const threadKindOf = (flags: ThreadKindFlags): ThreadKind => {
  if (flags.isCompanion) return "companion";
  if (flags.isChronicler) return flags.isChannel ? "channel" : "chronicler";
  if (flags.isAside) return "aside";
  if (flags.isRitualRun) return "ritualRun";
  return flags.hasParent ? "errand" : "quest";
};

/** Why a thread of this kind may not call a tool, or null when the kind permits it (listing and call share this rule). */
export const threadToolRefusalOf = (kind: ThreadKind, name: string): string | null => {
  const rules = threadKindRules[kind];
  if (rules.onlyTools !== null) return rules.onlyTools.has(name) ? null : rules.onlyToolsRefusal;
  const restriction = restrictedTools.get(name);
  if (restriction === undefined || restriction.allowed.has(kind)) return null;
  return restriction.refusal;
};

/** Whether a thread of this kind lists and may call the named tool. */
export const mayCallThreadTool = (kind: ThreadKind, name: string): boolean => threadToolRefusalOf(kind, name) === null;

/** What a query returns of a thread's stored flags, one column each. */
export type ThreadKindRow = { readonly [Flag in keyof ThreadKindFlags]: number };

/** The columns of a `ThreadKindRow`, for a query with the thread `t` and its quest `m`. */
export const threadKindColumnsOf = (sql: SqlClient.SqlClient) =>
  sql`(t.parent_id IS NOT NULL) AS hasParent,
      t.is_aside AS isAside,
      (m.chronicler_channel IS NOT NULL) AS isChannel,
      ${isQuestKindOf(sql, "chronicler")} AS isChronicler,
      ${isQuestKindOf(sql, "companion")} AS isCompanion,
      ${isRitualRunOf(sql)} AS isRitualRun`;

/** A thread's kind, from the columns of its row. */
export const threadKindOfRow = (row: ThreadKindRow): ThreadKind =>
  threadKindOf({
    hasParent: row.hasParent === 1,
    isAside: row.isAside === 1,
    isChannel: row.isChannel === 1,
    isChronicler: row.isChronicler === 1,
    isCompanion: row.isCompanion === 1,
    isRitualRun: row.isRitualRun === 1,
  });

/** Reads a thread's kind and current blocker from storage, or null when no such non-deleting thread exists. */
export const readThreadKindAndBlocker = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<ThreadKindRow & { blocker: string | null }>`SELECT t.blocker, ${threadKindColumnsOf(sql)}
    FROM threads t JOIN missions m ON m.id = t.mission_id
    WHERE t.id = ${threadId} AND ${isNotBeingDeletedOf(sql)}`;
  if (row === undefined) return null;
  return { blocker: row.blocker, kind: threadKindOfRow(row) };
});

/** Reads a thread's kind from storage, or null when no such non-deleting thread exists. */
export const readThreadKind = Effect.fnUntraced(function* (threadId: string) {
  const row = yield* readThreadKindAndBlocker(threadId);
  return row === null ? null : row.kind;
});
