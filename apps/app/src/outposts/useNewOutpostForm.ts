import { type CreateRepositoryOutpost, type OutpostArchivePreview, outpostSlugOf } from "@outlore/contracts";
import { useState } from "react";
import { messageOf, type ServiceClient } from "../foundation/client";
import { creationRealmIdOf, useRealms } from "../realms";
import type { NewOutpost } from "./newOutpostModal";
import { newOutpostRequestOf } from "./newOutpostRequest";
import { folderNameOf } from "./outpostLabels";
import { proposedOutpostOf } from "./outpostRecovery";
import type { OutpostSource } from "./outpostSourceChoices";

/** What the new-outpost form needs of the app around it. */
export type NewOutpostFormInput = {
  readonly client: ServiceClient;
  /** When opened from a quest, skip the source choice and name the selected folder. */
  readonly isFolderRequired: boolean;
  /** The outpost the form starts from. */
  readonly initial: NewOutpost;
  /** Closes the form, which a busy creation refuses. */
  readonly onCancel: () => void;
  /** Selects the successfully created or recovered outpost in the calling form. */
  readonly onCreated?: (outpost: NewOutpost) => void;
};

/**
 * The new-outpost form (realm-workspaces): the source being visited, its folder and name as the owner edits them, and
 * the creation itself, holding why it was refused, an archived outpost that matches, and a name another outpost took.
 */
export function useNewOutpostForm({ client, isFolderRequired, initial, onCancel, onCreated }: NewOutpostFormInput) {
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
  /** Takes the folder the picker chose, naming the outpost after it while its name is still empty. */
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
  const changeName = (name: string) => {
    setEditing({ ...editing, name });
    setDuplicate(false);
    setError(null);
  };
  const changeRepository = (value: string) => {
    setRepository(value);
    setDuplicate(false);
    setError(null);
  };
  return {
    archived,
    backToSources: () => setIsChoosingSource(true),
    cancel,
    changeName,
    changeRepository,
    choose,
    chooseSource,
    closeFolderPicker: () => setIsPicking(false),
    /** Finishes with the outpost as proposed, selecting it in the calling form and closing. */
    complete,
    create,
    /** Puts the archived outpost that matched away, back to naming the new one. */
    dismissRecovery: () => setArchived(null),
    editing,
    error,
    isBusy,
    isChoosingSource,
    isClone,
    isDuplicate,
    isPicking,
    isReady,
    isRepository,
    openFolderPicker: () => setIsPicking(true),
    proposed,
    repository,
    source,
  };
}
