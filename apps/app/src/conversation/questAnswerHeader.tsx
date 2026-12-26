import { type MessageId, type MissionId, type QuestAnswer, referenceTokensOf } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles } from "../foundation/theme";
import { useMentionables } from "../foundation/useMentionables";
import { questAnswerHeaderOf } from "./questAnswerRules";

/** One-line header above a quest's answer in a channel, linking to the quest and (for follow-ups) the answered message. */
export function QuestAnswerHeader({
  answer,
  client,
  onOpenMessage,
  onOpenMission,
}: {
  answer: QuestAnswer;
  client: ServiceClient;
  onOpenMessage?: (missionId: MissionId, messageId: MessageId) => void;
  onOpenMission: (missionId: MissionId) => void;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const mentionables = useMentionables(client, referenceTokensOf(answer.answers?.excerpt ?? "").length > 0);
  const parts = questAnswerHeaderOf(answer, mentionables);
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
