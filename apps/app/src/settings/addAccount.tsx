import type { HarnessList, HarnessName } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { harnessLabels } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { Button } from "../ui/button";
import { useProviderStyles } from "./providerStyles";

/** The foot of a harness's accounts: Add account, which opens a name field in place. */
export function AddAccount({
  client,
  harness,
  onChanged,
  onError,
}: {
  client: ServiceClient;
  harness: HarnessName;
  onChanged: (list: HarnessList) => void;
  onError: (message: string | null) => void;
}) {
  const styles = useStyles();
  const providerStyles = useProviderStyles();
  // The new account's name while adding; null when not.
  const [label, setLabel] = useState<string | null>(null);
  const adding = useOwnerAction();
  if (label === null) {
    return (
      <View style={providerStyles.addRow}>
        <Button isPrimary={false} label="+ Add account" onPress={() => setLabel("")} />
      </View>
    );
  }
  const add = () =>
    adding.run(() =>
      client.request({ _tag: "AddAccount", harness, label }).then(
        (list) => {
          setLabel(null);
          onChanged(list);
          onError(null);
        },
        (reason) => onError(messageOf(reason)),
      ),
    );
  return (
    <View style={providerStyles.addRow}>
      <TextInput
        accessibilityLabel={`New ${harnessLabels[harness]} account name`}
        autoFocus
        maxLength={80}
        onChangeText={setLabel}
        onSubmitEditing={add}
        placeholder="Name of another account, such as Work"
        style={[styles.input, styles.flex, providerStyles.addInput]}
        value={label}
      />
      <Button label="Add account" onPress={add} />
      <Pressable accessibilityRole="button" onPress={() => setLabel(null)}>
        <Text style={styles.link}>Cancel</Text>
      </Pressable>
    </View>
  );
}
