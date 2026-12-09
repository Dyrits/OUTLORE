import type { MessageId, MissionId, QuestAnswer } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles } from "../foundation/theme";
import { questAnswerHeaderOf } from "./questAnswerRules";

/** One-line header above a quest's answer in a channel, linking to the quest and (for follow-ups) the answered message. */
export function QuestAnswerHeader({
  answer,
  onOpenMessage,
  onOpenMission,
}: {
  answer: QuestAnswer;
  onOpenMessage?: (missionId: MissionId, messageId: MessageId) => void;
  onOpenMission: (missionId: MissionId) => void;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const parts = questAnswerHeaderOf(answer);
  const { followUp } = parts;
  return (
    <View style={local.row}>
      <Text style={styles.muted}>From </Text>
      <Pressable accessibilityRole="button" onPress={() => onOpenMission(parts.missionId)}>
        <Text numberOfLines={1} style={[styles.muted, styles.link]}>
          {parts.title}
        </Text>
      </Pressable>
      {followUp !== null && (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            onOpenMessage !== undefined
              ? onOpenMessage(parts.missionId, followUp.messageId)
              : onOpenMission(parts.missionId)
          }
          style={local.followUp}
        >
          <Text numberOfLines={1} style={styles.muted}>
            {followUp.label}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles(() => ({
  followUp: { flexShrink: 1 },
  row: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", marginBottom: 4 },
}));
