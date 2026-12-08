import type { Answer, Choice, Question } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { choiceActions } from "./choiceCard";
import { answersOf, type ChoiceDraft, emptyDraft, pickOption, pickOther, typeOther } from "./questionAnswers";
import { questionOriginOf } from "./questionOrigin";

// The history line is drawn in its own file; it is re-exported so the conversation keeps importing it from here.
export { QuestionLine } from "./questionLine";

/** The lines that say which quest and errand a question comes from; pressing them opens it. */
function OriginLink({ onPress, question }: { onPress: () => void; question: Question }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress}>
      {questionOriginOf(question).map((line) => (
        <Text key={line.key} numberOfLines={1} style={styles.link}>
          {line.title}
        </Text>
      ))}
    </Pressable>
  );
}

function AnswerButton({
  isDisabled = false,
  label,
  onPress,
  isPrimary = false,
}: {
  isDisabled?: boolean;
  label: string;
  onPress: () => void;
  isPrimary?: boolean;
}) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={[styles.answer, isPrimary && styles.answerPrimary, isDisabled && { opacity: 0.4 }]}
    >
      <Text style={[styles.answerText, isPrimary && styles.answerTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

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
  const [error, setError] = useState<string | null>(null);
  const actions = choiceActions(
    choices,
    drafts,
    (answers) => client.request({ _tag: "AnswerChoices", answers, questionId: question.id }),
    setError,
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
    <ActionCard client={client} isDisabled={isDisabled} onOpenMission={onOpenMission} question={question} />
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

/** An open approval question with its buttons, separating the quest's quoted summary from the exact command. */
function ActionCard({
  client,
  isDisabled = false,
  question,
  onOpenMission,
}: {
  client: ServiceClient;
  isDisabled?: boolean;
  question: Question;
  onOpenMission?: () => void;
}) {
  const styles = useStyles();
  const [denial, setDenial] = useState("");
  const [error, setError] = useState<string | null>(null);
  const send = (answer: Answer, message: string | null = null) =>
    client.request({ _tag: "AnswerQuestion", answer, message, questionId: question.id }).then(
      () => setError(null),
      (reason) => setError(messageOf(reason)),
    );
  const canAlwaysAllow = answersOf(question).includes("AlwaysAllow");
  return (
    <View style={styles.question}>
      {onOpenMission !== void 0 && <OriginLink onPress={onOpenMission} question={question} />}
      <Text style={styles.muted}>The quest says</Text>
      <Text style={styles.questionText}>“{question.summary}”</Text>
      {question.details !== "" && (
        <View style={styles.details}>
          <Text style={styles.muted}>Exactly</Text>
          <Text style={styles.code}>{question.details}</Text>
          {question.permission !== null && (
            <Text style={styles.muted}>
              Always allow saves: {question.permission}
              {question.pattern === null ? "" : ` (${question.pattern})`}
            </Text>
          )}
        </View>
      )}
      <View style={styles.chips}>
        <AnswerButton isDisabled={isDisabled} isPrimary label="Allow" onPress={() => send("Allow")} />
        {canAlwaysAllow && (
          <AnswerButton isDisabled={isDisabled} label="Always allow" onPress={() => send("AlwaysAllow")} />
        )}
        <AnswerButton
          isDisabled={isDisabled}
          label="Deny"
          onPress={() => send("Deny", denial.trim() === "" ? null : denial)}
        />
      </View>
      {canAlwaysAllow && question.reach != null && <Text style={styles.muted}>{question.reach}</Text>}
      <TextInput
        editable={!isDisabled}
        onChangeText={setDenial}
        placeholder="Optional, with Deny: why, or what to do instead"
        style={styles.input}
        value={denial}
      />
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}
