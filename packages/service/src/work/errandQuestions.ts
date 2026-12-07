import type { Choice } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { countChatter } from "./chatter.ts";
import { changed, unchanged } from "./followUps.ts";
import { insertMessage } from "./messaging.ts";
import { isErrandArchivedOf, isNotBeingDeletedOf, isQuestStandingOf } from "./questVisibility.ts";
import { readThreadKind } from "./threadKind.ts";

// Redirects an errand's multiple-choice questions to its parent quest instead of asking the owner (Task 37, Batch 3c).

/** Text returned to an errand whose choice question was redirected to its parent quest. */
export const errandChoiceRefusalText =
  "Your question was sent to your quest. The owner does not answer errands. End your turn now; the answer arrives as a message.";

/** Formats an errand's choice question(s) as a thread message sent to its parent quest. */
export const formatErrandChoicesMessage = (
  errandTitle: string,
  errandId: string,
  choices: ReadonlyArray<Choice>,
): string => {
  const lines = choices.map((choice) => {
    const options = choice.options.map((option) =>
      option.description.trim() === "" ? option.label : `${option.label}: ${option.description.trim()}`,
    );
    const rules = [
      choice.multiple ? "choose any number" : "choose one",
      ...(choice.allowsOther ? ["or answer freely"] : []),
    ];
    return options.length === 0
      ? `- ${choice.question}`
      : `- ${choice.question} (${rules.join(", ")}) Options: ${options.join("; ")}`;
  });
  return [`Errand "${errandTitle}" asks:`, ...lines, `Answer with send_thread_message to ${errandId}.`].join("\n");
};

/**
 * Outcome of checking whether a choice prompt from `threadId` should go to its parent quest instead of the owner.
 * Only applies to thread kind `errand`; falls back to asking the owner when the parent cannot answer.
 */
export type ErrandChoiceRedirect =
  | { readonly _tag: "AskOwner" }
  | { readonly _tag: "Redirected"; readonly text: string };

/**
 * Redirects a choice question from an errand to its parent thread when the parent can take it.
 * Falls back to `AskOwner` if the caller is not an errand, or if the parent is Failed, Stopped, Fulfilled,
 * archived, ended, or paused by the chatter guard.
 */
export const redirectErrandChoices = Effect.fnUntraced(function* (threadId: string, choices: ReadonlyArray<Choice>) {
  const kind = yield* readThreadKind(threadId);
  if (kind !== "errand") return unchanged<ErrandChoiceRedirect>({ _tag: "AskOwner" });

  const sql = yield* SqlClient.SqlClient;
  const [info] = yield* sql<{
    errandTitle: string;
    isChatterPaused: number;
    isParentArchived: number;
    isParentQuestEnded: number;
    parentId: string | null;
    parentState: string | null;
  }>`SELECT e.title AS errandTitle, e.parent_id AS parentId,
      p.state AS parentState,
      ${isErrandArchivedOf(sql, "p")} AS isParentArchived,
      ${isQuestStandingOf(sql, ["done", "archived"], "m")} AS isParentQuestEnded,
      EXISTS (
        SELECT 1 FROM chatter c
        WHERE c.pause_id IS NOT NULL
          AND ((c.first_id = e.id AND c.second_id = p.id) OR (c.first_id = p.id AND c.second_id = e.id))
      ) AS isChatterPaused
    FROM threads e
    JOIN missions m ON m.id = e.mission_id
    LEFT JOIN threads p ON p.id = e.parent_id AND ${isNotBeingDeletedOf(sql, "p")}
    WHERE e.id = ${threadId}`;

  if (
    info === undefined ||
    info.parentId === null ||
    info.parentState === null ||
    info.parentState === "Failed" ||
    info.parentState === "Stopped" ||
    info.parentState === "Fulfilled" ||
    info.isParentArchived === 1 ||
    info.isParentQuestEnded === 1 ||
    info.isChatterPaused === 1
  ) {
    return unchanged<ErrandChoiceRedirect>({ _tag: "AskOwner" });
  }

  const text = formatErrandChoicesMessage(info.errandTitle, threadId, choices);
  const { threadsToWake } = yield* insertMessage({
    fromThreadId: threadId,
    isQueued: false,
    isResult: false,
    text,
    threadId: info.parentId,
  });
  // The redirected question is a thread message like any other: it counts toward the chatter threshold.
  return changed<ErrandChoiceRedirect>(
    { _tag: "Redirected", text: errandChoiceRefusalText },
    { threadsToWake, turnsToCancel: yield* countChatter(threadId, info.parentId) },
  );
});
