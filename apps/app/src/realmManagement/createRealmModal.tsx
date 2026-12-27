import { useState, useSyncExternalStore } from "react";
import { Text, TextInput, View } from "react-native";
import { CrestSetGallery } from "../crest";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { galleryThemeOf } from "../foundation/themeGallery";
import { cardOfRealm, hostIdFromKey, hostKeyOf, realmNameLimit, realmNameProblemOf, useRealms } from "../realms";
import { RealmAppearanceRows } from "../realms/appearance";
import { Button } from "../ui/button";
import { Fold, FoldGroup } from "../ui/fold";
import { DialogFooter, OutpostDialog } from "../ui/outpostDialog";
import { Choice } from "../ui/pickers";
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
  const nameProblem = realmNameProblemOf(draft.name);
  const chosenHostName = hosts.find((host) => host.key === hostKey)?.name ?? "the host";
  const isChosenHostLive = client !== null && hostKeyOf(client.hostId) === hostKey;
  const chooseHost = (nextKey: string) => {
    if (isBusy || nextKey === hostKey) return;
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
    <OutpostDialog isBusy={isBusy} onCancel={onCancel} title="New Realm">
      <View style={local.field}>
        <Text style={local.label}>Name</Text>
        <TextInput
          accessibilityLabel="Realm name"
          autoFocus
          editable={!isBusy}
          maxLength={realmNameLimit}
          onChangeText={(name) => {
            keepDraft({ name });
            clearCreationFailure();
          }}
          placeholder="Personal, Work, a client"
          placeholderTextColor={colors.placeholder}
          style={styles.input}
          value={draft.name}
        />
      </View>
      <View style={local.field}>
        <Text style={local.label}>Lives on</Text>
        <View style={local.hosts}>
          <Choice
            // A menu's name replaces the words on it, so the name says the computer chosen.
            accessibilityLabel={`Lives on: ${chosenHostName}`}
            isDisabled={isBusy}
            label={(key) => hosts.find((host) => host.key === key)?.label ?? "Choose a host"}
            onChange={chooseHost}
            options={hosts.map((host) => host.key)}
            value={hostKey}
          />
          <Button isDisabled={isBusy} isPrimary={false} isQuiet label="Add a host" onPress={onAddHost} />
        </View>
      </View>
      <View style={local.field}>
        <Text style={local.label}>Crest</Text>
        <CrestSetGallery
          isCompact
          onSelect={(number) => keepDraft({ crest: { number } })}
          selected={draft.crest.number}
        />
      </View>
      <FoldGroup initial={null}>
        <Fold id="appearance" summary={galleryThemeOf(draft.theme.name).label} title="Theme and Look">
          <RealmAppearanceRows
            look={draft.look}
            onChangeLook={(look) => keepDraft({ look })}
            onChangeTheme={(theme) => keepDraft({ theme })}
            theme={draft.theme}
          />
        </Fold>
      </FoldGroup>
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
      <DialogFooter>
        <Button isDisabled={isBusy} isPrimary={false} isQuiet label="Cancel" onPress={onCancel} />
        <Button
          isDisabled={isBusy || nameProblem !== null || !isChosenHostLive}
          label={!isChosenHostLive ? `Waiting for ${chosenHostName}…` : isBusy ? "Creating…" : "Create Realm"}
          onPress={create}
        />
      </DialogFooter>
    </OutpostDialog>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  field: { gap: 6 },
  hosts: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 8 },
  label: { color: colors.textMuted, fontSize: fontSizes.sm, fontWeight: "600" },
}));
