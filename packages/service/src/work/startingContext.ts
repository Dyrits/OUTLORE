import { join } from "node:path";
import type { HarnessName } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { notFound, tokensOf } from "../core/index.ts";
import {
  companionInstructionsOf,
  guildmasterInstructionsOf,
  positionLineOf,
  type ThreadPosition,
  threadInstructionsOf,
} from "../harness/index.ts";
import { loreContextOf, loreInstructions } from "../lore/index.ts";
import { isQuestKindOf, readThreadRealm } from "../quests/index.ts";
import { budgetLineOf } from "./budgetScopes.ts";
import { readGuildmasterContextOf } from "./guildmasterContext.ts";
import { journalContextOf, journalInstructions } from "./journal.ts";
import { openerContextOf } from "./openerContext.ts";
import { readOwnCopy } from "./ownCopies.ts";
import { readThreadAccount } from "./providerAccount.ts";
import { type ThreadKind, threadKindOf, threadKindRules } from "./threadKind.ts";
import { namingLineOf } from "./titles.ts";
import { prepareWorkingFolder, readThreadWorkspace, ScratchRoot } from "./workspaces.ts";

// A thread's starting context (thread-tree, Opening a thread): the system part, the same every turn, and the note each turn's message carries.
// A thread's turns and the warning before a thread opens read the same parts.

/** What one turn of a thread starts from: its system part, its note, and where it works. */
export type TurnContext = {
  /** The system part: the working folder and the instructions every thread receives, without titles. */
  readonly context: string;
  readonly cwd: string;
  readonly isInWorkspace: boolean;
  /** What changes turn to turn: the titles, the journal, the opener's messages, lore, and the budget line. */
  readonly note: string;
  /** The note's lore and journal in full, for the next turn of the same session to compare with. */
  readonly given: GivenParts;
};

/** The parts of a note a session keeps, which a later turn gives again only when they changed. */
export type GivenParts = Pick<Sections, "journal" | "lore">;

/** A starting context by part, each the text the harness receives. */
export type Sections = {
  readonly budget: string | null;
  readonly instructions: string;
  readonly journal: string;
  readonly lore: string;
  readonly openerMessages: string | null;
  readonly position: string;
  readonly workspace: string;
};

/** Whom a starting context is for: a thread, or one about to be opened. */
export type Subject = {
  /** Whether the owner explicitly named the mission, which keeps the naming nudge off even if they chose "Quest". */
  readonly isTitleByUser: boolean;
  /** The thread's kind, which selects its instructions, journal, position line, and naming nudge. */
  readonly kind: ThreadKind;
  /** The thread whose scope the lore comes from: the thread itself, or the opener of one about to be opened. */
  readonly loreThreadId: string;
  readonly missionId: string;
  readonly openerMessages: string | null;
  /** Its opener's latest messages, for a thread's first turn only; null otherwise. */
  readonly openerTail: string | null;
  readonly position: ThreadPosition;
};

/** The tokens of a part that may be absent: none when it is. */
export const tokensOfPart = (part: string | null) => (part === null ? 0 : tokensOf(part));

const instructionsByKind = {
  channel: (subject: Subject) => [guildmasterInstructionsOf(subject.position.threadId, true), loreInstructions],
  chronicler: (subject: Subject) => [guildmasterInstructionsOf(subject.position.threadId, false), loreInstructions],
  companion: (subject: Subject) => [companionInstructionsOf(subject.position.threadId)],
  thread: (subject: Subject) => [threadInstructionsOf(subject.position), journalInstructions, loreInstructions],
} satisfies Record<(typeof threadKindRules)[ThreadKind]["instructions"], (subject: Subject) => ReadonlyArray<string>>;

const journalByKind = {
  briefingOnly: (subject: Subject) => journalContextOf(subject.missionId, { isBriefingOnly: true }),
  chronicler: (subject: Subject) =>
    Effect.gen(function* () {
      const realmId = subject.kind === "channel" ? yield* readThreadRealm(subject.position.threadId) : null;
      return yield* readGuildmasterContextOf(realmId);
    }),
  full: (subject: Subject) => journalContextOf(subject.missionId, { isBriefingOnly: false }),
  none: () => Effect.succeed(""),
} satisfies Record<
  (typeof threadKindRules)[ThreadKind]["journal"],
  (subject: Subject) => Effect.Effect<string, unknown, SqlClient.SqlClient>
>;

/** Reads every text section of a thread's starting context. */
export const readSections = Effect.fnUntraced(function* (subject: Subject, workspace: string) {
  const rules = threadKindRules[subject.kind];
  return {
    budget: yield* budgetLineOf(subject.missionId, yield* readThreadAccount(subject.position.threadId)),
    instructions: instructionsByKind[rules.instructions](subject).join("\n\n"),
    journal: yield* journalByKind[rules.journal](subject),
    lore: yield* loreContextOf(subject.loreThreadId),
    openerMessages: openerContextOf(subject.openerMessages, subject.openerTail),
    position: rules.hasPositionLine
      ? [positionLineOf(subject.position), namingLineOf(subject)].filter((line) => line !== null).join(" ")
      : "",
    workspace,
  } satisfies Sections;
});

// The system part stays the same across a session's turns: rewriting it restarts the process and invalidates
// the cache and earlier thinking. What changes turn to turn, titles included (CHG-0058), rides on the note.
const systemPartOf = (sections: Sections) => [sections.workspace, sections.instructions].join("\n\n");

/** A part as it is, or its heading alone with a line saying it did not change since the session was last given it. */
const sinceOf = (part: string, given: string | undefined) =>
  part === "" || part !== given ? part : `${part.split("\n", 1)[0]}\nUnchanged since it was last given above.`;

const noteOf = (sections: Sections, given: GivenParts | null) =>
  [
    sections.position,
    sinceOf(sections.journal, given?.journal),
    sections.openerMessages,
    sinceOf(sections.lore, given?.lore),
    sections.budget,
  ]
    .filter((part) => part !== null)
    .join("\n\n");

/** Who a thread's turn context is for, and where it works. */
export const readThreadSubject = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{
    harness: HarnessName;
    guildmasterId: string | null;
    isAside: number;
    isChannel: number;
    isCompanion: number;
    isGuildmaster: number;
    isRitualRun: number;
    isTitleByUser: number;
    missionId: string;
    openerMessages: string | null;
    openerTail: string | null;
    parentId: string | null;
    parentTitle: string | null;
    title: string;
    turnCount: number;
  }>`
      SELECT t.mission_id AS missionId, t.harness, t.title, t.parent_id AS parentId, p.title AS parentTitle,
        t.is_aside AS isAside, t.opener_messages AS openerMessages, t.opener_tail AS openerTail,
        ${isQuestKindOf(sql, "chronicler")} AS isGuildmaster, ${isQuestKindOf(sql, "companion")} AS isCompanion,
        (t.parent_id IS NOT NULL AND t.parent_id = m.top_thread_id
          AND EXISTS (SELECT 1 FROM rituals r WHERE r.mission_id = m.id)) AS isRitualRun,
        m.is_title_by_user AS isTitleByUser,
        (m.chronicler_channel IS NOT NULL) AS isChannel,
        (SELECT COUNT(*) FROM turns u WHERE u.thread_id = t.id) AS turnCount,
        (SELECT g.top_thread_id FROM missions g WHERE ${isQuestKindOf(sql, "chronicler", "g")} AND g.chronicler_channel IS NULL LIMIT 1) AS guildmasterId
      FROM threads t JOIN missions m ON m.id = t.mission_id LEFT JOIN threads p ON p.id = t.parent_id
      WHERE t.id = ${threadId}`;
  if (row === undefined) return yield* notFound("No such thread.");
  const kind = threadKindOf({
    hasParent: row.parentId !== null,
    isAside: row.isAside === 1,
    isChannel: row.isChannel === 1,
    isChronicler: row.isGuildmaster === 1,
    isCompanion: row.isCompanion === 1,
    isRitualRun: row.isRitualRun === 1,
  });
  const position = {
    guildmasterId: threadKindRules[kind].isChronicler ? null : row.guildmasterId,
    isAside: kind === "aside",
    parent: row.parentId === null ? null : { id: row.parentId, title: row.parentTitle ?? "" },
    threadId,
    title: row.title,
  };
  // A Companion reads the lore of the conversation it was asked in.
  const [companion] =
    kind === "companion"
      ? yield* sql<{ parentThreadId: string }>`
          SELECT parent_thread_id AS parentThreadId FROM companion_threads WHERE thread_id = ${threadId}`
      : [];
  return {
    harness: row.harness,
    ownCopy: yield* readOwnCopy(threadId),
    subject: {
      isTitleByUser: row.isTitleByUser === 1,
      kind,
      loreThreadId: companion?.parentThreadId ?? threadId,
      missionId: row.missionId,
      openerMessages: row.openerMessages,
      // The turn is admitted before its context is read, so a thread's first turn is the only one it has.
      openerTail: row.turnCount <= 1 ? row.openerTail : null,
      position,
    },
    workspace: yield* readThreadWorkspace(threadId),
  };
});

/**
 * The thread's starting context for its next turn, with its scratch folder made when it has no workspace.
 * `given` is what the session this turn continues still holds, null when it holds nothing.
 */
export const prepareStartingContext = Effect.fnUntraced(function* (threadId: string, given: GivenParts | null = null) {
  const scratchRoot = yield* ScratchRoot;
  const { ownCopy, subject, workspace } = yield* readThreadSubject(threadId);
  const folder = yield* prepareWorkingFolder(workspace, join(scratchRoot, subject.missionId), ownCopy);
  const sections = yield* readSections(subject, folder.context);
  return {
    context: systemPartOf(sections),
    cwd: folder.cwd,
    // Chronicler's journal part is its dashboard, which every turn gives in full (quest coordination, Context).
    given: {
      journal: threadKindRules[subject.kind].journal === "chronicler" ? "" : sections.journal,
      lore: sections.lore,
    },
    isInWorkspace: workspace !== null,
    note: noteOf(sections, given),
  } satisfies TurnContext;
});
