import { type CreateRepositoryOutpost, type OutpostArchivePreview, outpostSlugOf } from "@outlore/contracts";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { messageOf } from "../foundation/client";
import { useTheme } from "../foundation/theme";
import { creationRealmIdOf, useRealms } from "../realms";
import { FolderPicker } from "./folderPicker";
import { newOutpostRequestOf } from "./newOutpostRequest";
import { folderNameOf } from "./outpostLabels";
import { useOutpostModalStyles } from "./outpostModalStyles";
import { proposedOutpostOf } from "./outpostRecovery";
import { OutpostRecoveryModal } from "./outpostRecoveryModal";
import { type OutpostSource, OutpostSourceChoices } from "./outpostSourceChoices";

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
  const { activeRealmId, hasActiveRealmCard } = useRealms();
  const realmId = creationRealmIdOf({ activeRealmId, hasActiveRealmCard });
  const [editing, setEditing] = useState(initial);
  const [isChoosingSource, setIsChoosingSource] = useState(!isFolderRequired);
  const [source, setSource] = useState<OutpostSource>("Folder");
  const [repository, setRepository] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [isBusy, setBusy] = useState(false);
  const [isDuplicate, setDuplicate] = useState(false);
  const [archived, setArchived] = useState<OutpostArchivePreview | null>(null);
  const isClone = source === "GitHub" || source === "GitUrl";
  const isRepository = source === "Project" || isClone;
  const proposed = source === "Folder" ? proposedOutpostOf(editing) : { ...editing, name: outpostSlugOf(editing.name) };
  const repositorySource: (typeof CreateRepositoryOutpost.Type)["source"] | null =
    source === "Project"
      ? { _tag: "Project" }
      : source === "GitHub"
        ? { _tag: "GitHub", repository }
        : source === "GitUrl"
          ? { _tag: "GitUrl", url: repository }
          : null;
  const isReady =
    !isChoosingSource &&
    proposed.name !== "" &&
    (source === "Empty" || proposed.path !== "") &&
    (!isClone || repository.trim() !== "") &&
    !isBusy;
  const complete = () => {
    onCreated?.(proposed);
    onCancel();
  };
  const cancel = () => {
    if (!isBusy) onCancel();
  };
  const create = async (shouldAllowDuplicateName = false) => {
    if (!isReady) return;
    setBusy(true);
    setError(null);
    try {
      const name = proposed.name;
      const allowDuplicateName = shouldAllowDuplicateName;
      const outcome =
        repositorySource === null
          ? await client.request(
              newOutpostRequestOf({
                allowDuplicateName,
                folder: source === "Empty" ? null : proposed.path,
                name,
                realmId,
                repository: null,
              }),
            )
          : await client.request(
              newOutpostRequestOf({
                allowDuplicateName,
                folder: null,
                name,
                realmId,
                repository: { parent: proposed.path, source: repositorySource },
              }),
            );
      if (outcome?._tag === "ArchivedMatch") {
        setArchived(outcome.archived);
        return;
      }
      if (outcome?._tag === "NameTaken") {
        setDuplicate(true);
        return;
      }
      complete();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  };
  const choose = (path: string) => {
    setIsPicking(false);
    setError(null);
    setDuplicate(false);
    setEditing({
      ...editing,
      name: source === "Folder" && editing.name.trim() === "" ? folderNameOf(path) : editing.name,
      path,
    });
  };
  const chooseSource = (next: OutpostSource) => {
    setIsChoosingSource(false);
    if (next !== source) {
      setSource(next);
      setEditing({ ...editing, path: "" });
      setRepository("");
      setDuplicate(false);
      setError(null);
    }
  };
  if (archived !== null)
    return (
      <OutpostRecoveryModal
        client={client}
        initial={archived}
        onCancel={() => setArchived(null)}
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
                    onChangeText={(value) => {
                      setRepository(value);
                      setDuplicate(false);
                      setError(null);
                    }}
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
                    onPress={() => setIsPicking(true)}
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
                    onChangeText={(name) => {
                      setEditing({ ...editing, name });
                      setDuplicate(false);
                      setError(null);
                    }}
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
                  onPress={isFolderRequired ? cancel : () => setIsChoosingSource(true)}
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
      {isPicking && <FolderPicker client={client} onCancel={() => setIsPicking(false)} onChoose={choose} />}
    </Modal>
  );
}
