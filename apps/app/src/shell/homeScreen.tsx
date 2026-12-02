import type { MissionId } from "@outlore/contracts";
import { useState } from "react";
import { Text, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, fonts, makeThemedStyles } from "../foundation/theme";
import { useEmptyQuestRequest, useOpenInStartingRealm } from "../realms";
import { Button } from "../ui/button";

/** What the window shows while no quest is open: the sidebar holds every outpost and quest, so this only offers a start. */
export function HomeScreen({ client, onOpen }: { client: ServiceClient; onOpen: (id: MissionId) => void }) {
  const styles = useStyles();
  const local = useLocalStyles();
  const emptyQuestRequest = useEmptyQuestRequest();
  const openInStartingRealm = useOpenInStartingRealm();
  const [isStarting, setStarting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const start = async () => {
    setStarting(true);
    setFailure(null);
    try {
      await openInStartingRealm(client.request(emptyQuestRequest(null)), (quest) => onOpen(quest.missionId));
    } catch (reason) {
      setFailure(messageOf(reason));
    } finally {
      setStarting(false);
    }
  };
  return (
    <View accessibilityLabel="Home" style={local.page}>
      <Text style={local.title}>Pick a quest in the sidebar, or start one.</Text>
      <Button isDisabled={isStarting} label="Start a new quest" onPress={() => void start()} />
      {failure !== null && <Text style={styles.error}>{failure}</Text>}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  page: { alignItems: "center", backgroundColor: colors.page, flex: 1, gap: 14, justifyContent: "center", padding: 28 },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md },
}));
