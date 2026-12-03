import { outpostSlugOf, type WorkspaceChoice } from "@outlore/contracts";
import { useRef, useState } from "react";
import { Pressable, type StyleProp, Text, TextInput, type TextStyle, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { allMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { Button } from "../ui/button";
import { OutpostDialog } from "../ui/outpostDialog";
import { hasOutpostNameCollision } from "./outpostLabels";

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
  const [pending, setPending] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const edit = (name: string | null) => {
    editing.current = name;
    setDraft(name);
  };
  const save = async (typed: string, shouldAllowDuplicateName = false) => {
    const name = outpostSlugOf(typed);
    if (isBusy || name === "" || name === outpost.name) return;
    edit(null);
    setBusy(true);
    try {
      const active = await client.request(allMissions);
      if (!shouldAllowDuplicateName && hasOutpostNameCollision(name, active.workspaces, outpost.id)) {
        setPending(name);
        return;
      }
      await client.request({
        _tag: "RenameOutpost",
        allowDuplicateName: shouldAllowDuplicateName,
        name,
        workspaceId: outpost.id,
      });
      setError(null);
      setPending(null);
    } catch (reason) {
      setError(messageOf(reason));
      edit(name);
    } finally {
      setBusy(false);
    }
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
      {pending !== null && (
        <OutpostDialog isBusy={isBusy} onCancel={() => setPending(null)} title="Use the same outpost name?">
          <Text style={styles.body}>Another active outpost is named "{pending}". Use this name too?</Text>
          <View style={styles.inlineRow}>
            <Button isDisabled={isBusy} label="Cancel" onPress={() => setPending(null)} />
            <Button
              isDisabled={isBusy}
              label="Use this name"
              onPress={() => {
                void save(pending, true);
              }}
            />
          </View>
        </OutpostDialog>
      )}
    </View>
  );
}
