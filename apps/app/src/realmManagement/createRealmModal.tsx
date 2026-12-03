import { useState, useSyncExternalStore } from "react";
import { Text, TextInput, View } from "react-native";
import { CrestEditor } from "../crest";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles, useTheme } from "../foundation/theme";
import { cardOfRealm, hostIdFromKey, hostKeyOf, realmNameLimit, realmNameProblemOf, useRealms } from "../realms";
import { RealmAppearanceRows } from "../settings/realmAppearanceRows";
import { useThemeUndo } from "../settings/useThemeUndo";
import { Button } from "../ui/button";
import { OutpostDialog } from "../ui/outpostDialog";
import {
  clearCreationFailure,
  type HeldCreation,
  holdCreation,
  readCreationAttempt,
  readHeldCreation,
  resetHeldCreation,
  sendCreation,
  subscribeCreationAttempt,
} from "./heldCreation";
import { type CreationHost, createRealmRequestOf, type RealmCreationDraft } from "./realmCreationRules";

/** Props for the Create Realm dialog. */
export type CreateRealmModalProps = {
  readonly client: ServiceClient | null;
  /** Why the host the window is reaching for does not answer, or null. */
  readonly connectionFailure: string | null;
  /** The active host's identifier, or null for this computer. */
  readonly hostId: string | null;
  /** The computers the owner may create on. */
  readonly hosts: ReadonlyArray<CreationHost>;
  readonly onAddHost: () => void;
  readonly onCancel: () => void;
  /** Switches to a host, as the host menu does: creating on another host goes through the host switch. */
  readonly onChooseHost: (hostId: string | null) => void;
};

/** Creates a Realm: its name, its host, its Crest, its theme and Look; the new Realm becomes the one you are in. */
export function CreateRealmModal({
  client,
  connectionFailure,
  hostId,
  hosts,
  onAddHost,
  onCancel,
  onChooseHost,
}: CreateRealmModalProps) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { colors } = useTheme();
  const { switchRealm } = useRealms();
  const [creation, setCreation] = useState<HeldCreation>(readHeldCreation);
  // Held with the draft: the dialog remounts as the window moves between screens, while its send is still on its way.
  const { failure: error, isSending: isBusy } = useSyncExternalStore(
    subscribeCreationAttempt,
    readCreationAttempt,
    readCreationAttempt,
  );
  const { draft } = creation;
  const activeKey = hostKeyOf(hostId);
  const hostKey = creation.hostKey ?? activeKey;
  const keep = (next: HeldCreation) => {
    holdCreation(next);
    setCreation(next);
  };
  // A send carries the draft as it was, so nothing changes under it.
  const keepDraft = (change: Partial<RealmCreationDraft>) => {
    if (!isBusy) keep({ ...creation, draft: { ...draft, ...change } });
  };
  const themeUndo = useThemeUndo("draft", draft.theme, (theme) => keepDraft({ theme }));
  const nameProblem = realmNameProblemOf(draft.name);
  const chosenHostName = hosts.find((host) => host.key === hostKey)?.name ?? "the host";
  const isChosenHostLive = client !== null && hostKeyOf(client.hostId) === hostKey;
  const chooseHost = (nextKey: string) => {
    keep({ draft, hostKey: nextKey });
    clearCreationFailure();
    if (nextKey !== activeKey) onChooseHost(hostIdFromKey(nextKey));
  };
  const create = () => {
    if (nameProblem !== null || client === null || !isChosenHostLive) return;
    void sendCreation(async () => {
      const realm = await client.request(createRealmRequestOf(draft));
      switchRealm(cardOfRealm(realm, hostKey, chosenHostName, true));
      resetHeldCreation();
      onCancel();
    });
  };
  return (
    <OutpostDialog isBusy={isBusy} onCancel={onCancel} title="Create a Realm">
      <View style={local.fields}>
        <Text style={styles.body}>Name, unique among the host's active Realms</Text>
        <TextInput
          accessibilityLabel="Realm name"
          autoFocus
          editable={!isBusy}
          maxLength={realmNameLimit}
          onChangeText={(name) => {
            keepDraft({ name });
            clearCreationFailure();
          }}
          placeholder="Name the Realm"
          placeholderTextColor={colors.placeholder}
          style={styles.input}
          value={draft.name}
        />
      </View>
      <View style={local.fields}>
        <Text style={styles.body}>Host, the computer this Realm lives on and never leaves</Text>
        {hosts.map((host) => {
          const isChosen = host.key === hostKey;
          return (
            <View key={host.key} style={local.hostRow}>
              <Text style={local.hostName}>{host.label}</Text>
              {isChosen ? (
                <Text style={styles.muted}>{isChosenHostLive ? "Chosen" : "Switching…"}</Text>
              ) : (
                <Button isDisabled={isBusy} isPrimary={false} label="Choose" onPress={() => chooseHost(host.key)} />
              )}
            </View>
          );
        })}
        <Button isDisabled={isBusy} isPrimary={false} label="Add a host" onPress={onAddHost} />
      </View>
      <View style={local.fields}>
        <Text style={styles.body}>Crest, the shield every device knows this Realm by</Text>
        <CrestEditor crest={draft.crest} isDisabled={isBusy} onChange={(crest) => keepDraft({ crest })} />
      </View>
      <View style={local.fields}>
        <Text style={styles.body}>Theme and Look</Text>
        <RealmAppearanceRows
          canUndo={themeUndo.canUndo}
          look={draft.look}
          onChangeLook={(look) => keepDraft({ look })}
          onChangeTheme={themeUndo.changeTheme}
          onUndo={themeUndo.undo}
          theme={draft.theme}
        />
      </View>
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {!isChosenHostLive && connectionFailure !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {chosenHostName} does not answer: {connectionFailure}
        </Text>
      )}
      {draft.name !== "" && nameProblem !== null && <Text style={styles.error}>{nameProblem}</Text>}
      <Button
        isDisabled={isBusy || nameProblem !== null || !isChosenHostLive}
        label={!isChosenHostLive ? `Waiting for ${chosenHostName}…` : isBusy ? "Creating…" : "Create the Realm"}
        onPress={create}
      />
    </OutpostDialog>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  fields: { gap: 10 },
  hostName: { color: colors.text, flex: 1, fontWeight: "600" },
  hostRow: { alignItems: "center", flexDirection: "row", gap: 12 },
}));
