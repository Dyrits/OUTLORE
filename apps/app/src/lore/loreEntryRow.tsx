import type { LoreEntry } from "@outlore/contracts";
import { useState } from "react";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { agoOf } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { LoreEditor } from "./loreEditor";
import { LoreFields } from "./loreFields";
import { LoreRowFrame } from "./loreRowFrame";
import { loreDetailFieldsOf, loreMetaLineOf, loreScopeLineOf } from "./loreRows";
import { useLoreStyles } from "./loreStyles";

/**
 * One lore entry in the list: closed it is its text in two lines and a meta line; opened it shows the whole text, who
 * saved it and how it fades. Its menu edits, pins or unpins, restores it when it faded, deletes it and opens its history.
 */
export function LoreEntryRow({
  client,
  isOpen,
  isWide = false,
  loreEntry,
  now,
  onEdit,
  onHistory,
  onToggle,
}: {
  client: ServiceClient;
  isOpen: boolean;
  /** Whether there is room to show the kind and the age beside the text. */
  isWide?: boolean;
  loreEntry: LoreEntry;
  /** The moment the age is counted from. */
  now: number;
  /** Given where the entry opens beside the list: the edit is made there, and the row draws nothing under itself. */
  onEdit?: (() => void) | undefined;
  onHistory: () => void;
  onToggle: () => void;
}) {
  const styles = useStyles();
  const local = useLoreStyles();
  const [draft, setDraft] = useState<{ text: string } | null>(null);
  // One action at a time for the row: a second press while one is on its way is dropped.
  const { error, isPending, run } = useOwnerAction();
  const loreEntryId = loreEntry.id;
  const actions = [
    {
      label: "Edit",
      onPress: () => {
        if (onEdit !== undefined) return onEdit();
        // An edit already under way keeps what was typed, and stays the one its save closes.
        setDraft((current) => current ?? { text: loreEntry.text });
        if (!isOpen) onToggle();
      },
    },
    {
      label: loreEntry.isPinned ? "Unpin" : "Pin",
      onPress: () => run(() => client.request({ _tag: "PinIntel", isPinned: !loreEntry.isPinned, loreEntryId })),
    },
    ...(loreEntry.state === "Active"
      ? []
      : [{ label: "Restore", onPress: () => run(() => client.request({ _tag: "RestoreIntel", loreEntryId })) }]),
    // History takes the list's place, which would drop an edit under way.
    ...(draft === null ? [{ label: "History", onPress: onHistory }] : []),
    { label: "Delete", onPress: () => run(() => client.request({ _tag: "DeleteIntel", loreEntryId })) },
  ];
  return (
    <LoreRowFrame
      actions={actions}
      age={isWide ? agoOf(loreEntry.savedAt, now) : null}
      badge={isWide ? loreEntry.kind : null}
      footer={error !== null && <Text style={[styles.error, local.refusal]}>{error}</Text>}
      isAlwaysShort={onEdit !== undefined}
      isOpen={isOpen}
      label={loreMetaLineOf(loreEntry, now)}
      meta={isWide ? loreScopeLineOf(loreEntry) : loreMetaLineOf(loreEntry, now)}
      onToggle={onToggle}
      text={loreEntry.text}
    >
      {onEdit === undefined && (
        <>
          <View style={local.rowFields}>
            <LoreFields fields={loreDetailFieldsOf(loreEntry)} />
          </View>
          {draft !== null && (
            <LoreEditor
              isPending={isPending}
              onCancel={() => setDraft(null)}
              onSave={() =>
                run(() => client.request({ _tag: "EditIntel", loreEntryId, text: draft.text })).then(
                  // An edit cancelled and opened again since is another draft, which this answer does not close.
                  (outcome) => outcome._tag === "Done" && setDraft((current) => (current === draft ? null : current)),
                )
              }
              onType={(text) => setDraft({ text })}
              text={draft.text}
            />
          )}
        </>
      )}
    </LoreRowFrame>
  );
}
