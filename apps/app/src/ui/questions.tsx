import type { Choice, Question } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { AnswerButton } from "./answerButton";
import { ApprovalCard } from "./approvalCard";
import { choiceActions } from "./choiceCard";
import { OriginLink } from "./originLink";
import { type ChoiceDraft, emptyDraft, pickOption, pickOther, typeOther } from "./questionAnswers";

// The history line is drawn in its own file; it is re-exported so the conversation keeps importing it from here.
export { QuestionLine } from "./questionLine";

/** One choice of a choice question: its options to pick, and a field to type an answer of the owner's own. */
function ChoiceInput({
  choice,
  draft,
  onChange,
}: {
  choice: Choice;
  draft: ChoiceDraft;
  onChange: (draft: ChoiceDraft) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.details}>
      {choice.header !== "" && <Text style={styles.muted}>{choice.header}</Text>}
      <Text style={styles.questionText}>{choice.question}</Text>
      {choice.multiple && <Text style={styles.muted}>Choose any number.</Text>}
      <View style={styles.options}>
        {choice.options.map((option) => (
          <Pressable
            accessibilityLabel={option.label}
            accessibilityRole={choice.multiple ? "checkbox" : "radio"}
            accessibilityState={{ selected: draft.selected.includes(option.label) }}
            aria-checked={draft.selected.includes(option.label)}
            key={option.label}
            onPress={() => onChange(pickOption(choice, draft, option.label))}
            style={[styles.answer, styles.option, draft.selected.includes(option.label) && styles.answerPrimary]}
          >
            <Text style={[styles.answerText, draft.selected.includes(option.label) && styles.answerTextPrimary]}>
              {option.label}
            </Text>
            {option.description !== "" && <Text style={styles.muted}>{option.description}</Text>}
          </Pressable>
        ))}
        {choice.allowsOther && (
          <Pressable
            accessibilityLabel="Other"
            accessibilityRole={choice.multiple ? "checkbox" : "radio"}
            accessibilityState={{ selected: draft.isOtherChosen }}
            aria-checked={draft.isOtherChosen}
            onPress={() => onChange(pickOther(choice, draft))}
            style={[styles.answer, draft.isOtherChosen && styles.answerPrimary]}
          >
            <Text style={[styles.answerText, draft.isOtherChosen && styles.answerTextPrimary]}>Other</Text>
          </Pressable>
        )}
      </View>
      {draft.isOtherChosen && (
        <TextInput
          accessibilityLabel={`Your own answer to ${choice.question}`}
          onChangeText={(text) => onChange(typeOther(draft, text))}
          placeholder="Your own answer"
          style={styles.input}
          value={draft.other}
        />
      )}
    </View>
  );
}

/** An open choice question: every choice to answer, then Send, or Skip to leave it unanswered (CHG-0299). */
function ChoiceCard({
  choices,
  client,
  isDisabled = false,
  question,
  onOpenMission,
}: {
  choices: ReadonlyArray<Choice>;
  client: ServiceClient;
  isDisabled?: boolean;
  question: Question;
  onOpenMission?: () => void;
}) {
  const styles = useStyles();
  const [drafts, setDrafts] = useState<ReadonlyArray<ChoiceDraft>>(() => choices.map(() => emptyDraft));
  const { error, run } = useOwnerAction();
  const actions = choiceActions(choices, drafts, (answers) =>
    run(() => client.request({ _tag: "AnswerChoices", answers, questionId: question.id })),
  );
  const isSendDisabled = isDisabled || actions.isSendDisabled;
  return (
    <View style={styles.question}>
      {onOpenMission !== void 0 && <OriginLink onPress={onOpenMission} question={question} />}
      {choices.map((choice, index) => (
        <ChoiceInput
          choice={choice}
          draft={drafts[index] ?? emptyDraft}
          key={choice.question}
          onChange={(draft) => setDrafts(drafts.map((current, at) => (at === index ? draft : current)))}
        />
      ))}
      <View style={styles.chips}>
        <Pressable
          accessibilityState={{ disabled: isSendDisabled }}
          disabled={isSendDisabled}
          onPress={actions.send}
          style={[styles.answer, styles.answerPrimary, isSendDisabled && { opacity: 0.4 }]}
        >
          <Text style={[styles.answerText, styles.answerTextPrimary]}>Send</Text>
        </Pressable>
        <AnswerButton isDisabled={isDisabled} label="Skip" onPress={actions.skip} />
      </View>
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

/** An open question: its choices to answer, or an action with its buttons; outside its thread it also names its mission. */
export function QuestionCard({
  client,
  isDisabled = false,
  question,
  onOpenMission,
}: {
  client: ServiceClient;
  /** Disables answer controls while the host link is down (Task 33). */
  isDisabled?: boolean;
  question: Question;
  onOpenMission?: () => void;
}) {
  return question.choices === null ? (
    <ApprovalCard client={client} isDisabled={isDisabled} onOpenMission={onOpenMission} question={question} />
  ) : (
    <ChoiceCard
      choices={question.choices}
      client={client}
      isDisabled={isDisabled}
      onOpenMission={onOpenMission}
      question={question}
    />
  );
}
