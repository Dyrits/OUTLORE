import type { Realm } from "@outlore/contracts";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { CrestView } from "../crest";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles, outlineOf, radii, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { realmNameLimit } from "../realms";
import { Button } from "../ui/button";

/** The Archive's Realms: the host's archived Realms, each restorable whole or erasable for good (realm-workspaces). */
export function ArchivedRealms({ client }: { client: ServiceClient }) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { data, error } = useServiceQuery(client, { _tag: "ListArchivedRealms" });
  return (
    <View style={local.block}>
      <Text style={styles.title}>Realms</Text>
      {error !== null && <Text style={styles.error}>{error}</Text>}
      {data === null && error === null && <Text style={styles.muted}>Reading the archived Realms…</Text>}
      {data?.length === 0 && <Text style={styles.muted}>No archived Realms.</Text>}
      {data?.map((realm) => (
        <ArchivedRealmRow client={client} key={realm.id} realm={realm} />
      ))}
    </View>
  );
}

/** One archived Realm: restore it whole under its own name or a new one, or take the second step and erase it. */
function ArchivedRealmRow({ client, realm }: { client: ServiceClient; realm: Realm }) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { colors } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [rename, setRename] = useState<string | null>(null);
  const [isErasing, setErasing] = useState(false);
  const run = (request: Promise<unknown>) => {
    setBusy(true);
    setError(null);
    request.then(
      () => {
        setBusy(false);
        setRename(null);
        setErasing(false);
      },
      (reason) => {
        setError(messageOf(reason));
        setBusy(false);
      },
    );
  };
  const restore = (name: string | null) =>
    run(
      name === null
        ? client.request({ _tag: "RestoreRealm", realmId: realm.id })
        : client.request({ _tag: "RestoreRealm", name: name.trim(), realmId: realm.id }),
    );
  const erase = () =>
    run(
      client.request({
        _tag: "EraseRealm",
        archivedAt: realm.archivedAt ?? 0,
        realmId: realm.id,
      }),
    );
  return (
    <View style={local.realm}>
      <View style={local.head}>
        <CrestView crest={realm.crest} isDimmed size={28} />
        <View style={styles.flex}>
          <Text style={styles.body}>{realm.name}</Text>
          <Text style={styles.muted}>
            {realm.archivedAt === null ? "" : `Archived ${new Date(realm.archivedAt).toLocaleDateString()}`}
          </Text>
        </View>
        <Button isDisabled={isBusy} label="Restore whole" onPress={() => restore(null)} />
      </View>
      {rename !== null && (
        <View style={local.renameRow}>
          <TextInput
            accessibilityLabel={`New name for ${realm.name}`}
            editable={!isBusy}
            maxLength={realmNameLimit}
            onChangeText={setRename}
            placeholder={`Name the Realm instead of ${realm.name}`}
            placeholderTextColor={colors.placeholder}
            style={styles.input}
            value={rename}
          />
          <Button
            isDisabled={isBusy || rename.trim() === ""}
            label="Restore under this name"
            onPress={() => restore(rename)}
          />
        </View>
      )}
      {isErasing ? (
        <View style={local.eraseBox}>
          <Text style={styles.body}>
            Erase {realm.name} and everything archived with it, for good? Its Outposts, quests and lore cannot be
            brought back after this.
          </Text>
          <View style={local.actions}>
            <Button isDisabled={isBusy} label="Erase for good" onPress={erase} />
            <Button isDisabled={isBusy} isPrimary={false} label="Keep it archived" onPress={() => setErasing(false)} />
          </View>
        </View>
      ) : (
        <Button isDisabled={isBusy} isPrimary={false} label="Erase for good…" onPress={() => setErasing(true)} />
      )}
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
          {error.includes("already exists") && rename === null ? " Give it a new name to restore it." : ""}
        </Text>
      )}
      {rename === null && (
        <Button isDisabled={isBusy} isPrimary={false} label="Restore under a new name…" onPress={() => setRename("")} />
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors) => {
  const outline = outlineOf(colors);
  return {
    actions: { flexDirection: "row", gap: 8 },
    block: { gap: 10 },
    eraseBox: { gap: 8, marginTop: 6 },
    head: { alignItems: "center", flexDirection: "row", gap: 12 },
    realm: { ...outline, borderRadius: radii.md, gap: 10, padding: 16 },
    renameRow: { alignItems: "center", flexDirection: "row", gap: 8 },
  };
});
