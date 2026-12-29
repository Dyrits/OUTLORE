import type { DeletedLoreEntry, LoreEntry } from "@outlore/contracts";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { timeOf } from "../foundation/formatting";
import { scopeNameOf } from "../foundation/loreLabels";
import type { OwnerAction, OwnerActionState } from "../foundation/ownerAction";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { Button } from "../ui/button";
import { RowIcon } from "../ui/rowIcons";
import { LoreEditor } from "./loreEditor";
import { LoreFields } from "./loreFields";
import { loreDetailFieldsOf, loreScopeLineOf } from "./loreRows";
import { useLoreStyles } from "./loreStyles";
import { useEscapeToClose } from "./useEscapeToClose";

/** The text being rewritten, of the entry it belongs to: kept by the page, so choosing another entry keeps it. */
export type LoreDraft = { readonly id: LoreEntry["id"]; readonly text: string };

/** Where an entry's write from the panel stands, kept by the page like the draft, and the way to send one. */
export type LoreWrite = OwnerActionState & Pick<OwnerAction, "run">;

/** The panel beside the list: a title, a way to close it, and what the entry says. */
function Panel({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  const local = useLoreStyles();
  const { colors } = useTheme();
  useEscapeToClose(onClose);
  return (
    <View accessibilityLabel="Lore entry" role="complementary" style={local.panel}>
      <View style={local.panelHead}>
        <Text numberOfLines={1} style={local.panelTitle}>
          {title}
        </Text>
        <Pressable
          accessibilityLabel="Close the entry"
          accessibilityRole="button"
          onPress={onClose}
          style={local.panelClose}
        >
          <RowIcon name="close" tint={colors.textMuted} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={local.panelBody}>{children}</ScrollView>
    </View>
  );
}

/** The chosen entry of a wide page's list: its whole text, its details, and what the owner can do with it. */
export function LoreDetailPanel({
  client,
  draft,
  loreEntry,
  onClose,
  onDraft,
  onHistory,
  write: { error, isPending, run },
}: {
  client: ServiceClient;
  draft: LoreDraft | null;
  loreEntry: LoreEntry;
  onClose: () => void;
  /** Sets the draft; given a function, decides from the one held now. */
  onDraft: (next: LoreDraft | null | ((current: LoreDraft | null) => LoreDraft | null)) => void;
  onHistory: () => void;
  write: LoreWrite;
}) {
  const styles = useStyles();
  const local = useLoreStyles();
  const loreEntryId = loreEntry.id;
  const editing = draft !== null && draft.id === loreEntryId ? draft : null;
  return (
    <Panel onClose={onClose} title={loreEntry.kind}>
      <Text style={local.count}>{loreScopeLineOf(loreEntry)}</Text>
      {editing === null ? (
        <Text selectable style={local.panelText}>
          {loreEntry.text}
        </Text>
      ) : (
        <LoreEditor
          isPending={isPending}
          isStacked
          onCancel={() => onDraft(null)}
          onSave={() =>
            run(() => client.request({ _tag: "EditIntel", loreEntryId, text: editing.text })).then(
              // The page holds the action and the draft, so this lands whichever entry the panel shows by then. An edit
              // cancelled and opened again since is another draft, which this answer does not close.
              (outcome) => outcome._tag === "Done" && onDraft((current) => (current === editing ? null : current)),
            )
          }
          onType={(text) => onDraft({ id: loreEntryId, text })}
          text={editing.text}
        />
      )}
      <LoreFields fields={loreDetailFieldsOf(loreEntry)} />
      <View style={local.panelActions}>
        {editing === null && (
          <Button isPrimary={false} label="Edit" onPress={() => onDraft({ id: loreEntryId, text: loreEntry.text })} />
        )}
        <Button
          isPrimary={false}
          label={loreEntry.isPinned ? "Unpin" : "Pin"}
          onPress={() => run(() => client.request({ _tag: "PinIntel", isPinned: !loreEntry.isPinned, loreEntryId }))}
        />
        {loreEntry.state !== "Active" && (
          <Button
            isPrimary={false}
            label="Restore"
            onPress={() => run(() => client.request({ _tag: "RestoreIntel", loreEntryId }))}
          />
        )}
        <Button isPrimary={false} label="History" onPress={onHistory} />
        <Button
          isPrimary={false}
          isQuiet
          label="Delete"
          onPress={() => run(() => client.request({ _tag: "DeleteIntel", loreEntryId }))}
        />
      </View>
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </Panel>
  );
}

/** A deleted entry beside the list: its text, when it was deleted, and Undo deletion. */
export function DeletedLoreDetailPanel({
  client,
  loreEntry,
  onClose,
  onHistory,
  write: { error, run },
}: {
  client: ServiceClient;
  loreEntry: DeletedLoreEntry;
  onClose: () => void;
  onHistory: () => void;
  write: LoreWrite;
}) {
  const styles = useStyles();
  const local = useLoreStyles();
  return (
    <Panel onClose={onClose} title={loreEntry.kind}>
      <Text style={local.count}>{scopeNameOf(loreEntry.scopeLabel)}</Text>
      <Text selectable style={local.panelText}>
        {loreEntry.text}
      </Text>
      <LoreFields fields={[{ label: "Deleted", value: timeOf(loreEntry.deletedAt) }]} />
      <View style={local.panelActions}>
        <Button
          isPrimary={false}
          label="Undo deletion"
          onPress={() => run(() => client.request({ _tag: "UndoIntelChange", entryId: loreEntry.entryId }))}
        />
        <Button isPrimary={false} label="History" onPress={onHistory} />
      </View>
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </Panel>
  );
}
