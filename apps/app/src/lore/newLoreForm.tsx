import { LoreKind, type RealmId, type Request } from "@outlore/contracts";
import { type MutableRefObject, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { newRequestId, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { Button } from "../ui/button";
import { Choice } from "../ui/pickers";
import { loreSaveRequestOf } from "./loreRequests";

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
  onSaved,
  realmId,
  realmName,
  unanswered,
}: {
  client: ServiceClient;
  /** Hears that the host saved the lore, which the list uses to close the form. */
  onSaved?: (() => void) | undefined;
  realmId: RealmId;
  realmName: string;
  /** Each Realm's save the host has not confirmed, kept by the list so that it outlives this form. */
  unanswered: MutableRefObject<Map<RealmId, Extract<Request, { readonly _tag: "SaveIntel" }>>>;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  // A draft stays with the Realm it was typed for, so a switch never saves it into another.
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const text = drafts[realmId] ?? "";
  const keepText = (value: string) => setDrafts((previous) => ({ ...previous, [realmId]: value }));
  const [kind, setKind] = useState<LoreKind>("Fact");
  const { clearError, error, isPending, run } = useOwnerAction();
  const save = () => {
    const request = loreSaveRequestOf(unanswered.current.get(realmId) ?? null, { kind, realmId, text }, newRequestId);
    unanswered.current.set(realmId, request);
    // What follows a save stays in the work, so that it happens even when the form has closed by then.
    run(() =>
      client.request(request).then(() => {
        // A form closed and opened again may have sent another save since, whose marker stays.
        if (unanswered.current.get(realmId)?.requestId === request.requestId) unanswered.current.delete(realmId);
        keepText("");
        onSaved?.();
      }),
    );
  };
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.muted}>Write lore every quest of {realmName} reads, at the Realm's own scope.</Text>
      <TextInput
        accessibilityLabel="New lore for the Realm"
        editable={!isPending}
        onChangeText={(value) => {
          keepText(value);
          clearError();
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
        <Button
          isDisabled={isPending || text.trim() === ""}
          label={isPending ? "Saving…" : "Save the lore"}
          onPress={save}
        />
      </View>
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}
