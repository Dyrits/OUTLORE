import type { Answer, Question } from "@outlore/contracts";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { AnswerButton } from "./answerButton";
import { OriginLink } from "./originLink";
import { answersOf } from "./questionAnswers";
import { StateMark } from "./stateMarks";

/**
 * An open approval question: the quest's quoted summary apart from the exact command, then Allow once and Deny side by
 * side, and Always allow set apart under them, since it is the one that lasts.
 */
export function ApprovalCard({
  client,
  isDisabled = false,
  question,
  onOpenMission,
}: {
  client: ServiceClient;
  isDisabled?: boolean;
  question: Question;
  onOpenMission?: (() => void) | undefined;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const [denial, setDenial] = useState("");
  const { error, run } = useOwnerAction();
  const send = (answer: Answer, message: string | null = null) =>
    void run(() => client.request({ _tag: "AnswerQuestion", answer, message, questionId: question.id }));
  const canAlwaysAllow = answersOf(question).includes("AlwaysAllow");
  return (
    <View style={[styles.question, local.card]}>
      {onOpenMission !== void 0 && <OriginLink onPress={onOpenMission} question={question} />}
      <View style={local.title}>
        <StateMark size={12} state="Attention" />
        <Text style={styles.questionText}>Needs your approval</Text>
      </View>
      <Text style={styles.muted}>The quest says</Text>
      <Text style={local.summary}>“{question.summary}”</Text>
      {question.details !== "" && (
        <View style={[styles.details, local.exact]}>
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
      <View style={local.answers}>
        <AnswerButton
          isDisabled={isDisabled}
          isPrimary
          label="Allow once"
          onPress={() => send("Allow")}
          style={local.answer}
        />
        <AnswerButton
          isDisabled={isDisabled}
          label="Deny"
          onPress={() => send("Deny", denial.trim() === "" ? null : denial)}
          style={local.answer}
        />
      </View>
      {canAlwaysAllow && (
        <AnswerButton
          isDisabled={isDisabled}
          label="Always allow"
          onPress={() => send("AlwaysAllow")}
          style={local.lasting}
        />
      )}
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

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  answer: { alignItems: "center", flex: 1, justifyContent: "center", minHeight: 44 },
  answers: { flexDirection: "row", gap: 8 },
  card: { backgroundColor: colors.surface, borderColor: colors.warning },
  // A sunken box, so the exact command stands apart from the card around it.
  exact: { backgroundColor: colors.control },
  lasting: { alignItems: "center", backgroundColor: "transparent", borderWidth: 0, minHeight: 36, paddingTop: 8 },
  summary: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base },
  title: { alignItems: "center", flexDirection: "row", gap: 8 },
}));
