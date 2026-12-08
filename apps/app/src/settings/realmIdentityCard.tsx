import type { Realm, RealmCrest } from "@outlore/contracts";
import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { CrestSetGallery } from "../crest";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { realmNameLimit } from "../realms";
import { Button } from "../ui/button";
import { SettingsRule } from "../ui/settingsRule";
import { SettingsCard } from "./settingsParts";

/** Renames a Realm and edits its Crest, each change sent as it is chosen and a refusal shown as the service words it. */
export function RealmIdentityCard({ client, realm }: { client: ServiceClient; realm: Realm }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [name, setName] = useState(realm.name);
  const [error, setError] = useState<string | null>(null);
  const [crestError, setCrestError] = useState<string | null>(null);
  const trimmed = name.trim();
  const isRenaming = trimmed !== "" && trimmed !== realm.name;
  const changeCrest = (crest: RealmCrest) => {
    setCrestError(null);
    client
      .request({ _tag: "UpdateRealm", crest, realmId: realm.id })
      .catch((reason) => setCrestError(messageOf(reason)));
  };
  const rename = () => {
    if (!isRenaming) return;
    setError(null);
    client.request({ _tag: "UpdateRealm", name: trimmed, realmId: realm.id }).then(
      () => setError(null),
      (reason) => setError(messageOf(reason)),
    );
  };
  return (
    <SettingsCard icon="shield" summary="Its name, and the shield every device knows it by" title="Identity">
      <Text style={styles.muted}>Name, unique among this host's active Realms</Text>
      <View style={local.nameRow}>
        <TextInput
          accessibilityLabel="Realm name"
          maxLength={realmNameLimit}
          onChangeText={(value) => {
            setName(value);
            setError(null);
          }}
          placeholder="Name the Realm"
          placeholderTextColor={colors.placeholder}
          style={styles.input}
          value={name}
        />
        <Button isDisabled={!isRenaming} label="Rename" onPress={rename} />
      </View>
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <SettingsRule />
      <CrestSetGallery onSelect={(number) => changeCrest({ number })} selected={realm.crest.number} />
      {crestError !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {crestError}
        </Text>
      )}
    </SettingsCard>
  );
}

const local = StyleSheet.create({
  nameRow: { alignItems: "center", flexDirection: "row", gap: 12 },
});
