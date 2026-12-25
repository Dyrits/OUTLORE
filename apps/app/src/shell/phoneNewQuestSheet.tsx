import type { MissionId, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { Text } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { useRealmListing } from "../realms";
import { BottomSheet } from "../ui/bottomSheet";
import { PhoneIcon } from "./phoneIcons";
import { PhoneGroup, PhoneRow } from "./phoneList";
import { borderlandsName } from "./phoneListRules";
import { outpostOrderOf } from "./realmSidebar";
import { useStartAndOpenQuest } from "./useStartAndOpenQuest";

/** Asks where a new quest goes, an Outpost or the Borderlands, then starts it empty and opens it. */
export function PhoneNewQuestSheet({
  client,
  onClose,
  onOpen,
}: {
  client: ServiceClient;
  onClose: () => void;
  onOpen: (missionId: MissionId) => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { data, error } = useRealmListing(client, listedMissions);
  const { startAndOpen } = useStartAndOpenQuest(client);
  const [failure, setFailure] = useState<string | null>(null);
  const start = (outpostId: WorkspaceId | null) => {
    setFailure(null);
    void startAndOpen(outpostId, {
      open: (missionId) => {
        onClose();
        onOpen(missionId);
      },
      refuse: (reason) => setFailure(messageOf(reason)),
    });
  };
  const places = [
    ...outpostOrderOf(data?.workspaces ?? []).map((outpost) => ({ id: outpost.id, name: outpost.name })),
    { id: null, name: borderlandsName },
  ];
  return (
    <BottomSheet onClose={onClose} title="New quest in">
      {(failure ?? error) !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {failure ?? error}
        </Text>
      )}
      <PhoneGroup>
        {places.map((place) => (
          <PhoneRow
            accessibilityLabel={`New quest in ${place.name}`}
            key={place.id ?? "borderlands"}
            lead={<PhoneIcon color={colors.textSecondary} name={place.id === null ? "map" : "folder"} size={20} />}
            note={place.id === null ? "No Outpost" : undefined}
            onPress={() => start(place.id)}
            title={place.name}
          />
        ))}
      </PhoneGroup>
    </BottomSheet>
  );
}
