import { Effect, Match } from "effect";
import { SqlClient } from "effect/sql";
import type { CommandRunner } from "../command/index.ts";
import { HarnessFailure, type HarnessPrompt, type PromptAnswer, textFieldOf } from "../core/index.ts";
import type { ChoiceDecision } from "./approvalContracts.ts";
import type { Approvals } from "./approvals.ts";
import { redirectErrandChoices } from "./errandQuestions.ts";
import { readThreadKindAndBlocker, threadToolRefusalOf } from "./threadKind.ts";

// Asking the owner for a thread that cannot use a tool: Claude Code's permission prompts and the harnesses' own questions.

/** Why a thread may not call a thread tool now, or null: an unknown or deleting thread, its kind's rules, or the chatter guard. */
export const readCallerRefusal = Effect.fnUntraced(function* (threadId: string, name: string) {
  const caller = yield* readThreadKindAndBlocker(threadId);
  if (caller === null) return "Unknown thread.";
  const refusal = threadToolRefusalOf(caller.kind, name);
  if (refusal !== null) return refusal;
  if (caller.blocker === "Chatter" && name !== "send_thread_message" && name !== "report_result")
    return "Paused by the chatter guard. Wait for the owner.";
  return null;
});

/**
 * A thread's ask-the-owner capability for its turn request: the answer `answer_prompt` gives Claude Code,
 * without MCP. A store that cannot answer fails the turn rather than leave the harness waiting.
 */
export const askOwnerFor =
  (
    approvals: Approvals["Service"],
    sql: SqlClient.SqlClient,
    threadId: string,
    runKey: string = threadId,
    commands?: Pick<CommandRunner, "run">,
  ) =>
  (prompt: HarnessPrompt) =>
    Effect.gen(function* () {
      const refusal = yield* readCallerRefusal(threadId, "answer_prompt");
      if (refusal !== null) return { isAllowed: false, text: refusal } satisfies PromptAnswer;
      // The folder question is one-time: it never goes through the standing permissions (harness/threadFolder.ts).
      if (prompt.folderCheck !== undefined) {
        const answered = yield* approvals.askAboutFolder(threadId, {
          folder: textFieldOf(prompt.input, "file_path") ?? "",
          pointsTo: prompt.folderCheck.pointsTo,
          startsIn: prompt.folderCheck.startsIn,
          summary: textFieldOf(prompt.input, "description") ?? `${prompt.toolName} asks about its folder`,
        });
        return { isAllowed: answered.isAllowed, text: answered.text } satisfies PromptAnswer;
      }
      if (prompt.choices !== undefined) {
        return yield* askOrRedirectChoices(
          threadId,
          prompt.choices,
          approvals,
          commands === undefined ? null : (operation) => commands.run(operation),
        );
      }
      const decision = yield* approvals.answerPrompt(threadId, prompt, null, runKey);
      return {
        isAllowed: decision.isAllowed,
        text: decision.text,
      } satisfies PromptAnswer;
    }).pipe(
      Effect.provideService(SqlClient.SqlClient, sql),
      Effect.orDie,
      Effect.catchDefect((defect) =>
        Effect.fail(
          new HarnessFailure({
            reason: `Outlore could not ask about ${prompt.toolName}: ${defect instanceof Error ? defect.message : String(defect)}`,
          }),
        ),
      ),
    );

/** Redirects an errand's multiple-choice prompt to its parent quest when possible, else asks the owner. */
export const askOrRedirectChoices = Effect.fnUntraced(function* <E>(
  threadId: string,
  choices: NonNullable<HarnessPrompt["choices"]>,
  approvals: Pick<Approvals["Service"], "askChoices">,
  runRedirect:
    | ((
        operation: ReturnType<typeof redirectErrandChoices>,
      ) => Effect.Effect<{ readonly _tag: "AskOwner" } | { readonly _tag: "Redirected"; readonly text: string }, E>)
    | null,
) {
  if (runRedirect !== null) {
    const redirected = yield* runRedirect(redirectErrandChoices(threadId, choices));
    if (redirected._tag === "Redirected") {
      return { isAllowed: false, text: redirected.text } satisfies PromptAnswer;
    }
  }
  return promptAnswerOf(yield* approvals.askChoices(threadId, choices));
});

/** What a harness is told of the owner's choice: the answers, or why there are none. */
export const promptAnswerOf = (chosen: ChoiceDecision): PromptAnswer =>
  Match.valueTags(chosen, {
    Answered: ({ answers }) => ({ answers, isAllowed: true, text: "" }),
    Skipped: ({ text }) => ({ isAllowed: false, text }),
  });
