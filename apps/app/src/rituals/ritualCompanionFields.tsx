import { maxBackups } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { newRunnerOf, replacedIn } from "../editors/presetChain";
import { RunnerPanel } from "../editors/runnerPanel";
import { type Runner, useHarnesses } from "../editors/runners";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useRitualStyles } from "./ritualStyles";
import { Part, Word } from "./scheduleRow";

/** Primary Companion and ordered fallback Companions fields for creating or editing a Ritual. */
export function RitualCompanionFields({
  client,
  fallbacks,
  onFallbacks,
  onPrimary,
  primary,
}: {
  client: ServiceClient;
  fallbacks: ReadonlyArray<Runner>;
  onFallbacks: (fallbacks: ReadonlyArray<Runner>) => void;
  onPrimary: (primary: Runner) => void;
  primary: Runner;
}) {
  const styles = useStyles();
  const ritualStyles = useRitualStyles();
  const { data: harnesses } = useHarnesses(client);
  const addFallback = () => {
    onFallbacks([...fallbacks, newRunnerOf(harnesses, false, primary.harness)]);
  };
  return (
    <>
      <Part name="Companion">
        <RunnerPanel client={client} harnesses={harnesses} onChange={onPrimary} value={primary} />
      </Part>
      <Part name="If a run fails, fall back to">
        {fallbacks.map((fallback, index) => (
          // A fallback has no identity but its place in the list.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <View key={index}>
            <View style={ritualStyles.sentence}>
              <Word text={index === 0 ? "first" : "then"} />
              <View style={styles.flex} />
              <Pressable
                accessibilityLabel={`Remove fallback ${index + 1}`}
                accessibilityRole="button"
                onPress={() => onFallbacks(fallbacks.filter((_, other) => other !== index))}
              >
                <Text style={ritualStyles.remove}>Remove</Text>
              </Pressable>
            </View>
            <RunnerPanel
              client={client}
              harnesses={harnesses}
              onChange={(next) => onFallbacks(replacedIn(fallbacks, index, next))}
              value={fallback}
            />
          </View>
        ))}
        {fallbacks.length < maxBackups && (
          <Pressable accessibilityRole="button" onPress={addFallback}>
            <Text style={styles.link}>+ Add a fallback Companion</Text>
          </Pressable>
        )}
      </Part>
    </>
  );
}
