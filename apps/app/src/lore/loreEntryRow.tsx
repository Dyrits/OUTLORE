import type { LoreEntry } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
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
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const act = (request: Promise<unknown>, after: () => void) =>
    request.then(
      () => {
        after();
        setError(null);
      },
      (reason) => setError(messageOf(reason)),
    );
  return (
    <LoreRowFrame isOpen={isOpen} meta={loreMetaLineOf(loreEntry, now)} onToggle={onToggle} text={loreEntry.text}>
      {loreDetailLinesOf(loreEntry).map((line) => (
        <Text key={line} style={local.detail}>
          {line}
        </Text>
      ))}
      {draft === null ? (
        <View style={local.actions}>
          <Pressable onPress={() => setDraft(loreEntry.text)}>
            <Text style={styles.link}>Edit</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              act(
                client.request({ _tag: "PinIntel", isPinned: !loreEntry.isPinned, loreEntryId: loreEntry.id }),
                () => {},
              )
            }
          >
            <Text style={styles.link}>{loreEntry.isPinned ? "Unpin" : "Pin"}</Text>
          </Pressable>
          {loreEntry.state !== "Active" && (
            <Pressable
              onPress={() => act(client.request({ _tag: "RestoreIntel", loreEntryId: loreEntry.id }), () => {})}
            >
              <Text style={styles.link}>Restore</Text>
            </Pressable>
          )}
          <Pressable onPress={() => act(client.request({ _tag: "DeleteIntel", loreEntryId: loreEntry.id }), () => {})}>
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
            multiline
            onChangeText={setDraft}
            style={[styles.input, styles.flex]}
            value={draft}
          />
          <Pressable
            onPress={() =>
              act(client.request({ _tag: "EditIntel", loreEntryId: loreEntry.id, text: draft }), () => setDraft(null))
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
