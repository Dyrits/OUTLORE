import type { ThreadId } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { spanOf } from "../foundation/formatting";
import { countedOf } from "../foundation/labels";
import { useStyles } from "../foundation/styles";
import { QuestionLine } from "../ui/questions";
import { CallStep } from "./callStep";
import type { Step } from "./entries";
import { touchedFilesOf } from "./stepLabels";

/** A turn's settled actions and reported tool calls, folded under "2 steps · 16s · read 1 file" and listed when opened. */
export function StepsGroup({
  client,
  seconds,
  steps,
  threadId,
}: {
  client: ServiceClient;
  seconds: number;
  steps: ReadonlyArray<Step>;
  threadId: ThreadId;
}) {
  const styles = useStyles();
  const [isOpen, setIsOpen] = useState(false);
  const touched = touchedFilesOf(steps);
  const summary = [countedOf(steps.length, "step"), spanOf(seconds), touched].filter((part) => part !== "");
  return (
    <View>
      <Pressable
        accessibilityLabel={summary.join(", ")}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        aria-expanded={isOpen}
        onPress={() => setIsOpen(!isOpen)}
        style={styles.stepsHeader}
      >
        <Text style={styles.muted}>{isOpen ? "⌄" : "›"}</Text>
        <Text style={[styles.muted, { flexShrink: 1 }]}>{summary.join(" · ")}</Text>
      </Pressable>
      {isOpen && (
        <View style={styles.stepsList}>
          {steps.map((step) =>
            step._tag === "Action" ? (
              <QuestionLine isInList key={step.id} question={step.question} />
            ) : (
              <CallStep activity={step.activity} at={step.at} client={client} key={step.id} threadId={threadId} />
            ),
          )}
        </View>
      )}
    </View>
  );
}
