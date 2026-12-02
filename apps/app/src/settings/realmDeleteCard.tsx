import type { Realm, RealmDeletePreview } from "@outlore/contracts";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { Button } from "../ui/button";
import { startRealmDeletion } from "./realmDeletion";
import { realmDeleteWarningOf } from "./realmSettingsRules";
import { SettingsCard } from "./settingsParts";

/** Deletes a Realm: an empty one at once, one that holds anything after its exact counts are confirmed, the last never. */
export function RealmDeleteCard({
  client,
  isLastRealm,
  onDeleted,
  realm,
}: {
  client: ServiceClient;
  /** Whether the host has no other active Realm. */
  isLastRealm: boolean;
  onDeleted: () => void;
  realm: Realm;
}) {
  const styles = useStyles();
  const [preview, setPreview] = useState<RealmDeletePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const remove = () => client.request({ _tag: "DeleteRealm", realmId: realm.id });
  const run = (work: () => Promise<RealmDeletePreview | null>) => {
    setBusy(true);
    setError(null);
    work()
      .then(
        (awaiting) => {
          setPreview(awaiting);
          if (awaiting === null) onDeleted();
        },
        (reason) => setError(messageOf(reason)),
      )
      .finally(() => setBusy(false));
  };
  const start = () =>
    run(() =>
      startRealmDeletion({ preview: () => client.request({ _tag: "PreviewRealmDelete", realmId: realm.id }), remove }),
    );
  const confirm = () => run(() => remove().then(() => null));
  return (
    <SettingsCard
      icon="hourglass"
      summary="An empty Realm goes at once; one that holds anything is archived whole and can be restored"
      title={`Delete ${realm.name}`}
    >
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {isLastRealm && (
        <Text style={styles.muted}>
          This is the host's only Realm, and a host always keeps one: create another before deleting this one.
        </Text>
      )}
      {preview === null ? (
        <Button isDisabled={isBusy || isLastRealm} isPrimary={false} label="Delete this Realm" onPress={start} />
      ) : (
        <View style={local.confirmation}>
          <Text style={styles.body}>{realmDeleteWarningOf(preview, realm.name)}</Text>
          <View style={local.actions}>
            <Button isDisabled={isBusy} label="Delete and archive" onPress={confirm} />
            <Button isDisabled={isBusy} isPrimary={false} label="Cancel" onPress={() => setPreview(null)} />
          </View>
        </View>
      )}
    </SettingsCard>
  );
}

const local = StyleSheet.create({
  actions: { flexDirection: "row", gap: 12 },
  confirmation: { gap: 10 },
});
