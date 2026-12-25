import type { MissionId } from "@outlore/contracts";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { Button } from "../ui/button";
import { OutpostDialog } from "../ui/outpostDialog";
import { useRenameQuest } from "./useRenameQuest";

/** The new title's field with Save and Cancel; a refusal shows under it and a rename closes it. */
export function RenameQuestForm({
  client,
  missionId,
  onClose,
  title,
}: {
  client: ServiceClient;
  missionId: MissionId;
  onClose: () => void;
  title: string;
}) {
  const styles = useStyles();
  const [draft, setDraft] = useState(title);
  const { error, isPending, save } = useRenameQuest(client, missionId, onClose);
  return (
    <>
      <TextInput
        accessibilityLabel="Quest title"
        autoFocus
        onChangeText={setDraft}
        onSubmitEditing={() => save(draft)}
        style={styles.input}
        value={draft}
      />
      {error !== null && <Text style={styles.error}>{error}</Text>}
      <View style={styles.inlineRow}>
        <Button isDisabled={isPending} label="Save" onPress={() => save(draft)} />
        <Button isDisabled={isPending} isPrimary={false} label="Cancel" onPress={onClose} />
      </View>
    </>
  );
}

/** Renames a quest from its heading's menu (mission-tracking, Title). */
export function RenameQuestDialog(props: Parameters<typeof RenameQuestForm>[0]) {
  return (
    <OutpostDialog onCancel={props.onClose} title="Rename quest">
      <RenameQuestForm {...props} />
    </OutpostDialog>
  );
}
