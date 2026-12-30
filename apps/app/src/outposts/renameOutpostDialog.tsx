import { outpostSlugOf, type WorkspaceChoice } from "@outlore/contracts";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { Button } from "../ui/button";
import { OutpostDialog } from "../ui/outpostDialog";
import { DuplicateOutpostName } from "./duplicateOutpostName";
import { isRenameSettled, useRenameOutpost } from "./useRenameOutpost";

/** Renames an Outpost from a menu, away from its page. */
export function RenameOutpostDialog({
  client,
  onClose,
  outpost,
}: {
  client: ServiceClient;
  onClose: () => void;
  outpost: Pick<WorkspaceChoice, "id" | "name">;
}) {
  const styles = useStyles();
  const rename = useRenameOutpost(client, outpost);
  const [draft, setDraft] = useState(outpost.name);
  const save = async (typed: string, shouldAllowDuplicateName = false) => {
    const outcome = await rename.save(typed, shouldAllowDuplicateName);
    if (isRenameSettled(outcome)) onClose();
  };
  if (rename.duplicate !== null) {
    const { duplicate } = rename;
    return (
      <DuplicateOutpostName
        isBusy={rename.isBusy}
        name={duplicate}
        onCancel={rename.dismissDuplicate}
        onUse={() => void save(duplicate, true)}
      />
    );
  }
  return (
    <OutpostDialog isBusy={rename.isBusy} onCancel={onClose} title="Rename outpost">
      <TextInput
        accessibilityLabel="Outpost name"
        autoFocus
        maxLength={80}
        onChangeText={setDraft}
        onSubmitEditing={() => void save(draft)}
        style={styles.input}
        value={draft}
      />
      {rename.error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {rename.error}
        </Text>
      )}
      <View style={styles.inlineRow}>
        <Button
          isDisabled={rename.isBusy || outpostSlugOf(draft) === ""}
          label="Save"
          onPress={() => void save(draft)}
        />
        <Button isDisabled={rename.isBusy} isPrimary={false} label="Cancel" onPress={onClose} />
      </View>
    </OutpostDialog>
  );
}
