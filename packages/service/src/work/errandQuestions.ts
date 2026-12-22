import type { Choice } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { changed, unchanged } from "../command/index.ts";
import { countChatter } from "./chatter.ts";
import { insertMessage } from "./messaging.ts";
import { readErrandAbove } from "./reportAbove.ts";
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

/** Whether the chatter guard holds the exchange between the two threads. */
const isChatterPaused = Effect.fnUntraced(function* (threadId: string, parentId: string) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql`SELECT 1 FROM chatter c
    WHERE c.pause_id IS NOT NULL
      AND ((c.first_id = ${threadId} AND c.second_id = ${parentId}) OR (c.first_id = ${parentId} AND c.second_id = ${threadId}))
    LIMIT 1`;
  return rows.length > 0;
});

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

  const above = yield* readErrandAbove(threadId);
  if (
    above === null ||
    above.parentState === "Failed" ||
    above.parentState === "Stopped" ||
    above.parentState === "Fulfilled" ||
    above.isParentArchived === 1 ||
    above.isQuestOver === 1 ||
    (yield* isChatterPaused(threadId, above.parentId))
  ) {
    return unchanged<ErrandChoiceRedirect>({ _tag: "AskOwner" });
  }

  const text = formatErrandChoicesMessage(above.title, threadId, choices);
  yield* insertMessage({
    fromThreadId: threadId,
    isQueued: false,
    isResult: false,
    text,
    threadId: above.parentId,
  });
  // The redirected question is a thread message like any other: it counts toward the chatter threshold.
  return changed<ErrandChoiceRedirect>(
    { _tag: "Redirected", text: errandChoiceRefusalText },
    { turnsToCancel: yield* countChatter(threadId, above.parentId) },
  );
});
