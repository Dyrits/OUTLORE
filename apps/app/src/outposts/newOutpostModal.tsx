import { Pressable, Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useActiveHost } from "../foundation/hostContext";
import { useTheme } from "../foundation/theme";
import { Button } from "../ui/button";
import { DialogFooter, OutpostDialog } from "../ui/outpostDialog";
import { RowIcon } from "../ui/rowIcons";
import { useOpenerFocus } from "../ui/useOpenerFocus";
import { FolderPicker } from "./folderPicker";
import { useOutpostModalStyles } from "./outpostModalStyles";
import { OutpostRecoveryModal } from "./outpostRecoveryModal";
import { OutpostSourceChoices } from "./outpostSourceChoices";
import { useNewOutpostForm } from "./useNewOutpostForm";

/** An outpost being made: named. The path is empty until a folder is chosen, and stays so for an outpost tied to none. */
export type NewOutpost = { name: string; path: string };

/**
 * Makes an outpost: from a selected folder, or from any of the sources when opened from the sidebar.
 */
export function NewOutpostModal({
  client,
  isFolderRequired = true,
  initial,
  onCancel,
  onCreated,
}: {
  client: ServiceClient;
  /** When opened from a quest, skip the source choice and name the selected folder. */
  isFolderRequired?: boolean;
  initial: NewOutpost;
  onCancel: () => void;
  /** Selects the successfully created or recovered outpost in the calling form. */
  onCreated?: (outpost: NewOutpost) => void;
}) {
  const { colors } = useTheme();
  const local = useOutpostModalStyles();
  const host = useActiveHost();
  // The flow outlives its dialogs, so it gives the focus back when an archived Outpost's recovery ends it.
  useOpenerFocus();
  const {
    archived,
    cancel,
    changeName,
    changeRepository,
    choose,
    chooseSource,
    closeFolderPicker,
    complete,
    create,
    dismissRecovery,
    editing,
    error,
    isBusy,
    isClone,
    isDuplicate,
    isPicking,
    isReady,
    isRepository,
    openFolderPicker,
    proposed,
    repository,
    source,
  } = useNewOutpostForm({ client, initial, onCancel, onCreated });
  if (archived !== null)
    return (
      <OutpostRecoveryModal
        client={client}
        initial={archived}
        onCancel={dismissRecovery}
        onRecovered={complete}
        proposed={proposed}
      />
    );
  const folderAction = editing.path !== "" ? "Change folder" : isRepository ? "Choose destination" : "Choose folder";
  const nameLabel = isRepository ? "Outpost and folder name" : "Outpost name";
  return (
    <OutpostDialog isBusy={isBusy} onCancel={cancel} title="New Outpost">
      {!isFolderRequired && (
        <OutpostSourceChoices
          chosen={source}
          computer={host.hostId === null ? "this computer" : host.name}
          isDisabled={isBusy}
          onChoose={chooseSource}
        />
      )}
      {isClone && (
        <View style={local.field}>
          <Text style={local.label}>Git URL or GitHub owner/repo</Text>
          <TextInput
            accessibilityLabel="Git URL or GitHub owner/repo"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!isBusy}
            onChangeText={changeRepository}
            placeholder="https://host/owner/repo.git or owner/repo"
            placeholderTextColor={colors.placeholder}
            spellCheck={false}
            style={local.input}
            value={repository}
          />
        </View>
      )}
      {source !== "Empty" && (
        <View style={local.field}>
          <Text style={local.label}>{isRepository ? "Create it in" : "Folder"}</Text>
          <Pressable
            accessibilityLabel={editing.path === "" ? folderAction : `${folderAction}, ${editing.path}`}
            accessibilityRole="button"
            disabled={isBusy}
            onPress={openFolderPicker}
            style={[local.input, local.folder]}
          >
            <RowIcon name="folder" tint={colors.textMuted} />
            <Text numberOfLines={2} style={[local.path, editing.path === "" && local.pathEmpty]}>
              {editing.path === "" ? `${folderAction}…` : editing.path}
            </Text>
          </Pressable>
        </View>
      )}
      <View style={local.field}>
        <Text style={local.label}>{nameLabel}</Text>
        <TextInput
          accessibilityLabel={nameLabel}
          autoFocus={isFolderRequired}
          editable={!isBusy}
          maxLength={80}
          onChangeText={changeName}
          placeholder="Name the outpost"
          placeholderTextColor={colors.placeholder}
          style={local.input}
          value={editing.name}
        />
      </View>
      {isDuplicate && (
        <Text style={local.error}>Another active outpost is named "{proposed.name}". Use this name too?</Text>
      )}
      {error !== null && (
        <Text accessibilityRole="alert" style={local.error}>
          {error}
        </Text>
      )}
      <DialogFooter>
        <Button isDisabled={isBusy} isPrimary={false} isQuiet label="Cancel" onPress={cancel} />
        <Button
          isDisabled={!isReady}
          label={isBusy ? (isClone ? "Cloning…" : "Creating…") : isDuplicate ? "Use this name" : "Create Outpost"}
          onPress={() => {
            void create(isDuplicate);
          }}
        />
      </DialogFooter>
      {isPicking && <FolderPicker client={client} onCancel={closeFolderPicker} onChoose={choose} />}
    </OutpostDialog>
  );
}
