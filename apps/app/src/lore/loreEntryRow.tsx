import type { LoreEntry } from "@outlore/contracts";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { agoOf } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { Button } from "../ui/button";
import { LoreRowFrame } from "./loreRowFrame";
import { loreDetailLinesOf, loreMetaLineOf, loreScopeLineOf } from "./loreRows";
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
      isOpen={isOpen}
      label={loreMetaLineOf(loreEntry, now)}
      meta={isWide ? loreScopeLineOf(loreEntry) : loreMetaLineOf(loreEntry, now)}
      onToggle={onToggle}
      text={loreEntry.text}
    >
      {loreDetailLinesOf(loreEntry).map((line) => (
        <Text key={line} style={local.detail}>
          {line}
        </Text>
      ))}
      {draft !== null && (
        <View style={local.editor}>
          <TextInput
            accessibilityLabel="Lore text"
            editable={!isPending}
            multiline
            onChangeText={(text) => setDraft({ text })}
            style={[styles.input, local.editorField]}
            value={draft.text}
          />
          <Button
            label="Save"
            onPress={() =>
              run(() => client.request({ _tag: "EditIntel", loreEntryId, text: draft.text })).then(
                // An edit cancelled and opened again since is another draft, which this answer does not close.
                (outcome) => outcome._tag === "Done" && setDraft((current) => (current === draft ? null : current)),
              )
            }
          />
          <Button isPrimary={false} label="Cancel" onPress={() => setDraft(null)} />
        </View>
      )}
    </LoreRowFrame>
  );
}
