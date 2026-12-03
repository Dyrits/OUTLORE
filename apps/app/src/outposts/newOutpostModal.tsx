import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useTheme } from "../foundation/theme";
import { FolderPicker } from "./folderPicker";
import { useOutpostModalStyles } from "./outpostModalStyles";
import { OutpostRecoveryModal } from "./outpostRecoveryModal";
import { OutpostSourceChoices } from "./outpostSourceChoices";
import { useNewOutpostForm } from "./useNewOutpostForm";

/** An outpost being made: named. The path is empty until a folder is chosen, and stays so for an outpost tied to none. */
export type NewOutpost = { name: string; path: string };

/**
 * Names an outpost for a selected folder, or offers all sources when opened from the sidebar.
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
  const {
    archived,
    backToSources,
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
    isChoosingSource,
    isClone,
    isDuplicate,
    isPicking,
    isReady,
    isRepository,
    openFolderPicker,
    proposed,
    repository,
    source,
  } = useNewOutpostForm({ client, initial, isFolderRequired, onCancel, onCreated });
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
  return (
    <Modal animationType="fade" onRequestClose={cancel} transparent visible>
      <View style={local.backdrop}>
        <Pressable accessibilityLabel="Close" disabled={isBusy} onPress={cancel} style={StyleSheet.absoluteFill} />
        <ScrollView contentContainerStyle={local.menu} keyboardShouldPersistTaps="handled" style={local.scroll}>
          <Text style={local.menuTitle}>Visit a new outpost</Text>
          {isChoosingSource ? (
            <>
              <OutpostSourceChoices onChoose={chooseSource} />
              <Pressable accessibilityRole="button" onPress={cancel} style={local.menuButton}>
                <Text style={local.menuButtonText}>Cancel</Text>
              </Pressable>
            </>
          ) : (
            <>
              {isClone && (
                <View style={local.menuFields}>
                  <Text style={local.menuLabel}>
                    {source === "GitHub" ? "GitHub repository (owner/repo)" : "Git URL"}
                  </Text>
                  <TextInput
                    accessibilityLabel={source === "GitHub" ? "GitHub repository (owner/repo)" : "Git URL"}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoFocus
                    editable={!isBusy}
                    onChangeText={changeRepository}
                    placeholder={source === "GitHub" ? "owner/repo" : "https://host/owner/repo.git"}
                    placeholderTextColor={colors.placeholder}
                    spellCheck={false}
                    style={local.nameInput}
                    value={repository}
                  />
                </View>
              )}
              {source !== "Empty" && (
                <View style={local.folderRow}>
                  <Text numberOfLines={2} style={[local.menuPath, editing.path === "" && local.menuPathEmpty]}>
                    {editing.path !== ""
                      ? editing.path
                      : isRepository
                        ? "Choose where to create the outpost's folder"
                        : "No folder chosen"}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={isBusy}
                    onPress={openFolderPicker}
                    style={local.menuButton}
                  >
                    <Text style={local.menuButtonText}>
                      {editing.path !== "" ? "Change folder…" : isRepository ? "Choose destination…" : "Choose folder…"}
                    </Text>
                  </Pressable>
                </View>
              )}
              <View style={local.namingRow}>
                <View style={local.menuFields}>
                  <Text style={local.menuLabel}>{isRepository ? "Outpost and folder name" : "Outpost name"}</Text>
                  <TextInput
                    accessibilityLabel={isRepository ? "Outpost and folder name" : "Outpost name"}
                    autoFocus={!isClone}
                    editable={!isBusy}
                    maxLength={80}
                    onChangeText={changeName}
                    placeholder="Name the outpost"
                    placeholderTextColor={colors.placeholder}
                    style={local.nameInput}
                    value={editing.name}
                  />
                </View>
              </View>
              {isDuplicate && (
                <Text style={local.error}>Another active outpost is named "{proposed.name}". Use this name too?</Text>
              )}
              {error !== null && (
                <Text accessibilityRole="alert" style={local.error}>
                  {error}
                </Text>
              )}
              <View style={local.menuFooter}>
                <Pressable
                  accessibilityRole="button"
                  disabled={isBusy}
                  onPress={isFolderRequired ? cancel : backToSources}
                  style={local.menuButton}
                >
                  <Text style={local.menuButtonText}>{isFolderRequired ? "Cancel" : "Back"}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={!isReady}
                  onPress={() => {
                    void create(isDuplicate);
                  }}
                  style={[local.menuDone, !isReady && local.menuDoneOff]}
                >
                  <Text accessibilityLiveRegion="polite" style={local.menuDoneText}>
                    {isBusy
                      ? isClone
                        ? "Cloning…"
                        : "Creating…"
                      : isDuplicate
                        ? "Use this name"
                        : "Visit the outpost"}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      </View>
      {isPicking && <FolderPicker client={client} onCancel={closeFolderPicker} onChoose={choose} />}
    </Modal>
  );
}
