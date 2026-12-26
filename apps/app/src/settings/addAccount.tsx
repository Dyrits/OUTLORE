import type { HarnessList, HarnessName } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { harnessLabels } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { Button } from "../ui/button";
import { useProviderStyles } from "./providerStyles";

/** The name of another account, at the foot of its harness's card while it is being added. */
export function AddAccount({
  client,
  harness,
  onChanged,
  onClose,
  onError,
}: {
  client: ServiceClient;
  harness: HarnessName;
  onChanged: (list: HarnessList) => void;
  onClose: () => void;
  onError: (message: string | null) => void;
}) {
  const styles = useStyles();
  const providerStyles = useProviderStyles();
  const [label, setLabel] = useState("");
  const adding = useOwnerAction();
  const add = () =>
    adding.run(() =>
      client.request({ _tag: "AddAccount", harness, label }).then(
        (list) => {
          onClose();
          onChanged(list);
          onError(null);
        },
        (reason) => onError(messageOf(reason)),
      ),
    );
  return (
    <View style={providerStyles.form}>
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
        <Pressable accessibilityRole="button" onPress={onClose}>
          <Text style={styles.link}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}
