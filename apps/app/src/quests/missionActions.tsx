import type { MissionEnding, MissionSummary } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, type StyleProp, Text, TextInput, type TextStyle, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useEnding } from "../foundation/useEnding";
import { Button } from "../ui/button";
import { useRenameQuest } from "./useRenameQuest";

const endingLabels = { Archived: "Archive", Fulfilled: "Mark as done" } as const satisfies Record<
  MissionEnding,
  string
>;

/** The existing ending confirmation, shared with the conversation's archive action. */
export function EndingConfirmation({ ending }: { ending: ReturnType<typeof useEnding> }) {
  const styles = useStyles();
  if (ending.pending === null) return null;
  return (
    <View style={styles.failure}>
      <Text style={styles.body}>{ending.pending.preview.question}</Text>
      <View style={styles.inlineRow}>
        <Pressable disabled={ending.isBusy} onPress={ending.confirm}>
          <Text style={styles.link}>Stop and {endingLabels[ending.pending.ending].toLowerCase()}</Text>
        </Pressable>
        <Pressable disabled={ending.isBusy} onPress={ending.cancel}>
          <Text style={styles.link}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Reopen, on an archived quest, with why it was refused. */
export function ReopenQuestAction({
  client,
  isQuiet = false,
  mission,
}: {
  client: ServiceClient;
  /** An outline button, as in a list where every row has one. */
  isQuiet?: boolean;
  mission: MissionSummary;
}) {
  const styles = useStyles();
  const ending = useEnding(client, mission);
  return (
    <View style={{ gap: 8 }}>
      <Button
        isDisabled={ending.isBusy}
        isPrimary={!isQuiet}
        label="Reopen"
        onPress={() => ending.run(() => client.request({ _tag: "ReopenMission", missionId: mission.id }))}
      />
      {ending.error !== null && <Text style={styles.error}>{ending.error}</Text>}
    </View>
  );
}

/** The mission's title in its header; pressing it renames the mission (mission-tracking, Title). */
export function MissionTitle({
  client,
  mission,
  textStyle,
}: {
  client: ServiceClient;
  mission: MissionSummary;
  /** How the title reads at rest; the header's heading unless a panel wants it smaller. */
  textStyle?: StyleProp<TextStyle>;
}) {
  const styles = useStyles();
  const resolvedTextStyle = textStyle ?? styles.heading;
  const [draft, setDraft] = useState<string | null>(null);
  const { error, save: rename } = useRenameQuest(client, mission.id, () => setDraft(null));
  const save = () => {
    if (draft !== null) rename(draft);
  };
  if (draft === null) {
    return (
      <Pressable accessibilityLabel="Rename the quest" onPress={() => setDraft(mission.title)} style={styles.flex}>
        <Text numberOfLines={2} style={resolvedTextStyle}>
          {mission.title}
        </Text>
      </Pressable>
    );
  }
  return (
    <View style={[styles.flex, styles.inlineRow]}>
      <TextInput
        accessibilityLabel="Quest title"
        autoFocus
        onChangeText={setDraft}
        onSubmitEditing={save}
        style={[styles.input, styles.flex]}
        value={draft}
      />
      <Pressable onPress={save}>
        <Text style={styles.link}>Save</Text>
      </Pressable>
      <Pressable onPress={() => setDraft(null)}>
        <Text style={styles.link}>Cancel</Text>
      </Pressable>
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}
