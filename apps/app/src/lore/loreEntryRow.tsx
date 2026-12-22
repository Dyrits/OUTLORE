import type { LoreEntry } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { LoreRowFrame } from "./loreRowFrame";
import { loreDetailLinesOf, loreMetaLineOf } from "./loreRows";
import { useLoreStyles } from "./loreStyles";

/**
 * One lore entry in the list: closed it is its text in two lines and a meta line; opened it shows the whole text, who
 * saved it and how it fades, and Edit, Pin or Unpin, Restore when it faded, Delete, and its History.
 */
export function LoreEntryRow({
  client,
  isOpen,
  loreEntry,
  now,
  onHistory,
  onToggle,
}: {
  client: ServiceClient;
  isOpen: boolean;
  loreEntry: LoreEntry;
  /** The moment the meta line counts its age from. */
  now: number;
  onHistory: () => void;
  onToggle: () => void;
}) {
  const styles = useStyles();
  const local = useLoreStyles();
  const [draft, setDraft] = useState<{ text: string } | null>(null);
  // One action at a time for the row: a second press while one is on its way is dropped.
  const { error, isPending, run } = useOwnerAction();
  return (
    <LoreRowFrame isOpen={isOpen} meta={loreMetaLineOf(loreEntry, now)} onToggle={onToggle} text={loreEntry.text}>
      {loreDetailLinesOf(loreEntry).map((line) => (
        <Text key={line} style={local.detail}>
          {line}
        </Text>
      ))}
      {draft === null ? (
        <View style={local.actions}>
          <Pressable onPress={() => setDraft({ text: loreEntry.text })}>
            <Text style={styles.link}>Edit</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              run(() => client.request({ _tag: "PinIntel", isPinned: !loreEntry.isPinned, loreEntryId: loreEntry.id }))
            }
          >
            <Text style={styles.link}>{loreEntry.isPinned ? "Unpin" : "Pin"}</Text>
          </Pressable>
          {loreEntry.state !== "Active" && (
            <Pressable onPress={() => run(() => client.request({ _tag: "RestoreIntel", loreEntryId: loreEntry.id }))}>
              <Text style={styles.link}>Restore</Text>
            </Pressable>
          )}
          <Pressable onPress={() => run(() => client.request({ _tag: "DeleteIntel", loreEntryId: loreEntry.id }))}>
            <Text style={styles.link}>Delete</Text>
          </Pressable>
          <Pressable onPress={onHistory}>
            <Text style={styles.link}>History</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.inlineRow}>
          <TextInput
            accessibilityLabel="Lore text"
            editable={!isPending}
            multiline
            onChangeText={(text) => setDraft({ text })}
            style={[styles.input, styles.flex]}
            value={draft.text}
          />
          <Pressable
            onPress={() =>
              run(() => client.request({ _tag: "EditIntel", loreEntryId: loreEntry.id, text: draft.text })).then(
                // An edit cancelled and opened again since is another draft, which this answer does not close.
                (outcome) => outcome._tag === "Done" && setDraft((current) => (current === draft ? null : current)),
              )
            }
          >
            <Text style={styles.link}>Save</Text>
          </Pressable>
          <Pressable onPress={() => setDraft(null)}>
            <Text style={styles.link}>Cancel</Text>
          </Pressable>
        </View>
      )}
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </LoreRowFrame>
  );
}
