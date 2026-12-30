import { outpostSlugOf, type WorkspaceChoice } from "@outlore/contracts";
import { useRef, useState } from "react";
import { Pressable, type StyleProp, Text, TextInput, type TextStyle, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { DuplicateOutpostName } from "./duplicateOutpostName";
import { useRenameOutpost } from "./useRenameOutpost";

/** Renames an outpost inline, asking before accepting a duplicate active label. */
export function OutpostName({
  client,
  outpost,
  textStyle,
}: {
  client: ServiceClient;
  outpost: WorkspaceChoice;
  textStyle: StyleProp<TextStyle>;
}) {
  const styles = useStyles();
  const [draft, setDraft] = useState<string | null>(null);
  const editing = useRef<string | null>(null);
  const rename = useRenameOutpost(client, outpost);
  const { duplicate, error, isBusy } = rename;
  const edit = (name: string | null) => {
    editing.current = name;
    setDraft(name);
  };
  const save = async (typed: string, shouldAllowDuplicateName = false) => {
    const name = outpostSlugOf(typed);
    if (isBusy || name === "" || name === outpost.name) return;
    edit(null);
    // A refused name goes back into the field, to be put right.
    if ((await rename.save(typed, shouldAllowDuplicateName)) === "Failed") edit(name);
  };
  const submit = () => {
    const name = editing.current;
    if (name !== null) {
      edit(null);
      void save(name.trim());
    }
  };
  return (
    <View style={styles.flex}>
      {draft === null ? (
        <Pressable
          accessibilityHint="Press to rename the outpost"
          accessibilityRole="button"
          disabled={isBusy}
          onPress={() => edit(outpost.name)}
        >
          <Text numberOfLines={3} style={textStyle}>
            {outpost.name}
          </Text>
        </Pressable>
      ) : (
        <TextInput
          accessibilityLabel="Outpost name"
          autoFocus
          editable={!isBusy}
          maxLength={80}
          onBlur={submit}
          onChangeText={edit}
          onSubmitEditing={submit}
          style={textStyle}
          value={draft}
        />
      )}
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {duplicate !== null && (
        <DuplicateOutpostName
          isBusy={isBusy}
          name={duplicate}
          onCancel={rename.dismissDuplicate}
          onUse={() => void save(duplicate, true)}
        />
      )}
    </View>
  );
}
