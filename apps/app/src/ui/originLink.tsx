import type { Question } from "@outlore/contracts";
import { Pressable, Text } from "react-native";
import { useStyles } from "../foundation/styles";
import { questionOriginOf } from "./questionOrigin";

/** The lines that say which quest and errand a question comes from; pressing them opens it. */
export function OriginLink({ onPress, question }: { onPress: () => void; question: Question }) {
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
