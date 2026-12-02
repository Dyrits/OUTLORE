import type { MissionEnding, MissionSummary } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, type StyleProp, Text, TextInput, type TextStyle, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useEnding } from "../foundation/useEnding";
import { Button } from "../ui/button";
import { pinActionOf } from "./pinAction";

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

/** Mark as done, Archive, or Reopen, by how the mission stands: as links in a card, or as gilt buttons in the quest panel. */
export function MissionEndingActions({
  client,
  isButtons = false,
  mission,
  onOpen,
}: {
  client: ServiceClient;
  isButtons?: boolean;
  mission: MissionSummary;
  /** In a card: opens the quest itself, as the first of its links, when a press on the card only selects it. */
  onOpen?: () => void;
}) {
  const styles = useStyles();
  const ending = useEnding(client, mission);
  const reopen = () => ending.run(() => client.request({ _tag: "ReopenMission", missionId: mission.id }));
  const pin = pinActionOf(mission);
  const actions =
    mission.state === "Archived"
      ? [{ isPrimary: true, label: "Reopen", onPress: reopen }]
      : [
          ...(mission.state === "Fulfilled"
            ? []
            : [{ isPrimary: true, label: endingLabels.Fulfilled, onPress: () => ending.start("Fulfilled") }]),
          {
            isPrimary: mission.state === "Fulfilled",
            label: endingLabels.Archived,
            onPress: () => ending.start("Archived"),
          },
          ...(pin === null
            ? []
            : [{ isPrimary: false, label: pin.label, onPress: () => ending.run(() => client.request(pin.request)) }]),
        ];
  return (
    <View style={isButtons && { gap: 8 }}>
      <View style={[styles.inlineRow, isButtons && { gap: 10 }]}>
        {onOpen !== undefined && !isButtons && (
          <Pressable accessibilityRole="button" onPress={onOpen}>
            <Text style={[styles.link, { fontWeight: "700" }]}>Open</Text>
          </Pressable>
        )}
        {actions.map(({ isPrimary, label, onPress }) =>
          isButtons ? (
            <Button isDisabled={ending.isBusy} isPrimary={isPrimary} key={label} label={label} onPress={onPress} />
          ) : (
            <Pressable disabled={ending.isBusy && label !== "Reopen"} key={label} onPress={onPress}>
              <Text style={styles.link}>{label}</Text>
            </Pressable>
          ),
        )}
      </View>
      <EndingConfirmation ending={ending} />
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
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    if (draft === null) return;
    client.request({ _tag: "RenameMission", missionId: mission.id, title: draft }).then(
      () => {
        setDraft(null);
        setError(null);
      },
      (reason) => setError(messageOf(reason)),
    );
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
