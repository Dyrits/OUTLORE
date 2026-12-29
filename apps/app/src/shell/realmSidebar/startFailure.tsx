import { Pressable, Text } from "react-native";
import { useStyles } from "../../foundation/styles";
import type { useStartQuest } from "../useStartQuest";

/** Why a quest asked for from a row's menu did not start; pressing it puts it away. */
export function StartFailure({ quest }: { quest: ReturnType<typeof useStartQuest> }) {
  const styles = useStyles();
  if (quest.failure === null) return null;
  return (
    <Pressable accessibilityHint="Press to dismiss" accessibilityRole="button" onPress={quest.dismissFailure}>
      <Text accessibilityRole="alert" style={styles.error}>
        {quest.failure}
      </Text>
    </Pressable>
  );
}
