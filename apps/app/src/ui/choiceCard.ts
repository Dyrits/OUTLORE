import type { Choice } from "@outlore/contracts";
import { answersOfDrafts, type ChoiceDraft } from "./questionAnswers";

/** The actions a choice card offers for its current drafts; a Skip answers with no choice at all. */
export function choiceActions(
  choices: ReadonlyArray<Choice>,
  drafts: ReadonlyArray<ChoiceDraft>,
  request: (answers: ReadonlyArray<ReadonlyArray<string>> | null) => Promise<unknown>,
) {
  const answers = answersOfDrafts(choices, drafts);
  return {
    isSendDisabled: answers === null,
    send: () => (answers === null ? Promise.resolve() : request(answers)),
    skip: () => request(null),
  };
}
