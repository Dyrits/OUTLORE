import type { Realm } from "@outlore/contracts";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { CrestArtView } from "../crest";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { realmNameLimit } from "../realms";
import { ActionMenu } from "../ui/actionMenu";
import { Button } from "../ui/button";
import { CardRows } from "../ui/cardRows";
import { isErasureConfirmedFor, matchingArchivedRealmsOf } from "./archivedRealmRules";

/** The Archive's Realms: the host's archived Realms the search matches, each restorable whole or erasable for good. */
export function ArchivedRealms({ client, search }: { client: ServiceClient; search: string }) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { data, error, refresh } = useServiceQuery(client, { _tag: "ListArchivedRealms" });
  const shown = data === null ? null : matchingArchivedRealmsOf(data, search);
  return (
    <View style={local.block}>
      <Text style={local.heading}>Archived Realms</Text>
      {error !== null && (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
          <Button isPrimary={false} label="Try again" onPress={refresh} />
        </>
      )}
      {data === null && error === null && <Text style={styles.muted}>Reading the archived Realms…</Text>}
      {data?.length === 0 && <Text style={styles.muted}>No archived Realms.</Text>}
      {data !== null && data.length > 0 && shown?.length === 0 && (
        <Text style={styles.muted}>No archived Realm matches the search.</Text>
      )}
      {shown !== null && shown.length > 0 && (
        <CardRows>
          {shown.map((realm) => (
            <ArchivedRealmRow client={client} key={realm.id} realm={realm} />
          ))}
        </CardRows>
      )}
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
  // The archive the owner was asked to erase, by when it was made, or null while not asked.
  const [askedArchivedAt, setAskedArchivedAt] = useState<number | null>(null);
  const run = (request: Promise<unknown>) => {
    setBusy(true);
    setError(null);
    request.then(
      () => {
        setBusy(false);
        setRename(null);
        setAskedArchivedAt(null);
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
  const erase = (archivedAt: number) => run(client.request({ _tag: "EraseRealm", archivedAt, realmId: realm.id }));
  return (
    <View style={local.realm}>
      <View style={local.head}>
        <CrestArtView isDimmed name={realm.name} number={realm.crest.number} size={28} />
        <View style={styles.flex}>
          <Text style={local.name}>{realm.name}</Text>
          <Text style={local.meta}>
            {realm.archivedAt === null ? "" : `Archived ${new Date(realm.archivedAt).toLocaleDateString()}`}
          </Text>
        </View>
        <Button isDisabled={isBusy} isPrimary={false} label="Restore whole" onPress={() => restore(null)} />
        <ActionMenu
          accessibilityLabel={`More actions for ${realm.name}`}
          actions={[
            { label: "Restore under a new name…", onPress: () => setRename((typed) => typed ?? "") },
            { label: "Erase for good…", onPress: () => setAskedArchivedAt(realm.archivedAt) },
          ]}
          isDisabled={isBusy}
          width={240}
        />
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
            style={[styles.input, styles.flex]}
            value={rename}
          />
          <Button
            isDisabled={isBusy || rename.trim() === ""}
            label="Restore under this name"
            onPress={() => restore(rename)}
          />
          <Button isDisabled={isBusy} isPrimary={false} label="Cancel" onPress={() => setRename(null)} />
        </View>
      )}
      {askedArchivedAt !== null && isErasureConfirmedFor(askedArchivedAt, realm.archivedAt) && (
        <View style={local.eraseBox}>
          <Text style={styles.body}>
            Erase {realm.name} and everything archived with it, for good? Its Outposts, quests and lore cannot be
            brought back after this.
          </Text>
          <View style={local.actions}>
            <Button isDisabled={isBusy} label="Erase for good" onPress={() => erase(askedArchivedAt)} />
            <Button
              isDisabled={isBusy}
              isPrimary={false}
              label="Keep it archived"
              onPress={() => setAskedArchivedAt(null)}
            />
          </View>
        </View>
      )}
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
          {error.includes("already exists") && rename === null ? " Give it a new name to restore it." : ""}
        </Text>
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, isCompact }) => ({
  actions: { flexDirection: "row", gap: 8 },
  block: { gap: 8 },
  eraseBox: { gap: 8 },
  head: { alignItems: "center", flexDirection: "row", gap: 12 },
  heading: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
  meta: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  name: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
  realm: {
    borderColor: colors.border,
    borderTopWidth: 1,
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: isCompact ? 6 : 10,
  },
  renameRow: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 8 },
}));
