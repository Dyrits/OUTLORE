import type { MissionId } from "@outlore/contracts";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { Button } from "../ui/button";
import { useStartQuest } from "./useStartQuest";

/** What the window shows while no quest is open: the sidebar holds every outpost and quest, so this only offers a start. */
export function HomeScreen({ client, onOpen }: { client: ServiceClient; onOpen: (id: MissionId) => void }) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { failure, isStarting, start } = useStartQuest(client, null, onOpen);
  return (
    <View accessibilityLabel="Home" style={local.page}>
      <Text style={local.title}>Pick a quest in the sidebar, or start one.</Text>
      <Button isDisabled={isStarting} label="Start a new quest" onPress={() => void start()} />
      {failure !== null && <Text style={styles.error}>{failure}</Text>}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  page: { alignItems: "center", backgroundColor: colors.page, flex: 1, gap: 14, justifyContent: "center", padding: 28 },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md },
}));
