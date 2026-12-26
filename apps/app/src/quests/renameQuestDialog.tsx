import type { MissionId } from "@outlore/contracts";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { Button } from "../ui/button";
import { OutpostDialog } from "../ui/outpostDialog";
import { useRenameQuest } from "./useRenameQuest";

/** The new title's field with Save and Cancel; a refusal shows under it. */
export function RenameQuestForm({
  onClose,
  rename,
  title,
}: {
  onClose: () => void;
  rename: ReturnType<typeof useRenameQuest>;
  title: string;
}) {
  const styles = useStyles();
  const [draft, setDraft] = useState(title);
  const { error, isPending, save } = rename;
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

/** Renames a quest from its heading's menu (mission-tracking, Title). It stays while the name is on its way, and a
 * title changed elsewhere meanwhile replaces what was being typed. */
export function RenameQuestDialog({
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
  const rename = useRenameQuest(client, missionId, onClose);
  return (
    <OutpostDialog isBusy={rename.isPending} onCancel={onClose} title="Rename quest">
      <RenameQuestForm key={title} onClose={onClose} rename={rename} title={title} />
    </OutpostDialog>
  );
}
