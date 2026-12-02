import { LoreKind, type RealmId } from "@outlore/contracts";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { Button } from "../ui/button";
import { Choice } from "../ui/pickers";

const kindLabels = {
  Decision: "Decision",
  Fact: "Fact",
  Preference: "Preference",
  Rule: "Rule",
  Temporary: "Temporary",
} as const satisfies Record<LoreKind, string>;

/** The owner saves lore at the active Realm's scope, from the Lore page of all lore (realm-workspaces, Realm scopes). */
export function NewLoreForm({
  client,
  realmId,
  realmName,
}: {
  client: ServiceClient;
  realmId: RealmId;
  realmName: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  // A draft stays with the Realm it was typed for, so a switch never saves it into another.
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const text = drafts[realmId] ?? "";
  const keepText = (value: string) => setDrafts((previous) => ({ ...previous, [realmId]: value }));
  const [kind, setKind] = useState<LoreKind>("Fact");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const save = () => {
    setBusy(true);
    setError(null);
    client
      .request({ _tag: "SaveIntel", kind, realmId, text })
      .then(
        () => {
          keepText("");
          setError(null);
        },
        (reason) => setError(messageOf(reason)),
      )
      .finally(() => setBusy(false));
  };
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.muted}>Write lore every quest of {realmName} reads, at the Realm's own scope.</Text>
      <TextInput
        accessibilityLabel="New lore for the Realm"
        editable={!isBusy}
        onChangeText={(value) => {
          keepText(value);
          setError(null);
        }}
        placeholder="One fact, preference, decision, or rule per entry"
        placeholderTextColor={colors.placeholder}
        style={styles.input}
        value={text}
      />
      <View style={{ alignItems: "center", flexDirection: "row", gap: 12, justifyContent: "space-between" }}>
        <Choice
          accessibilityLabel="Kind of lore"
          label={(choice) => kindLabels[choice]}
          onChange={setKind}
          options={LoreKind.literals}
          value={kind}
        />
        <Button isDisabled={isBusy || text.trim() === ""} label={isBusy ? "Saving…" : "Save the lore"} onPress={save} />
      </View>
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}
