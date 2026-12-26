import type { ThreadId, WorkspaceChoice } from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { samePath } from "../foundation/paths";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { isHovered } from "../ui/pointer";
import { FolderPicker } from "./folderPicker";
import { type NewOutpost, NewOutpostModal } from "./newOutpostModal";
import { folderNameOf, outpostLabelOf } from "./outpostLabels";
import { tiedOutpostsOf } from "./tiedOutposts";

/**
 * Chooses a mission's outpost before it starts: the outposts that exist, each under its own crest, then no outpost for the
 * quest's scratch folder, then any other folder from Finder or Explorer. A folder that is not an outpost yet opens a menu to name it
 * and give it a crest, and becomes an outpost when imported, before any quest starts in it (workspace-attachment; CHG-0035).
 */
export function OutpostChooser({
  client,
  onChange,
  outposts,
  value,
}: {
  client: ServiceClient;
  onChange: (path: string | null) => void;
  /** The outposts that exist, by name. */
  outposts: ReadonlyArray<WorkspaceChoice>;
  /** The chosen folder, or null for the quest's scratch folder. */
  value: string | null;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const [isPicking, setIsPicking] = useState(false);
  // The folder being named in the menu that opens when one is chosen; null while the menu is closed.
  const [editing, setEditing] = useState<NewOutpost | null>(null);
  const choose = (path: string) => {
    setIsPicking(false);
    const known = outposts.find((outpost) => samePath(outpost.path, path));
    if (known !== undefined) onChange(known.path);
    else setEditing({ name: folderNameOf(path), path });
  };
  const sorted = tiedOutpostsOf(outposts);
  return (
    <View style={styles.section}>
      <View accessibilityLabel="Outpost" style={local.chips}>
        <Text style={local.label}>Outpost</Text>
        {sorted.map((outpost) => (
          <Chip
            isSelected={samePath(outpost.path, value)}
            key={outpost.id}
            // Pressing the chosen outpost again unchooses it, and the quest starts with no outpost.
            onPress={() => onChange(samePath(outpost.path, value) ? null : outpost.path)}
          >
            <Text numberOfLines={1} style={[local.chipText, samePath(outpost.path, value) && local.chipTextSelected]}>
              {outpostLabelOf(outpost, outposts)}
            </Text>
          </Chip>
        ))}
        <Chip onPress={() => setIsPicking(true)}>
          <Text style={local.chipPlus}>+</Text>
          <Text style={local.chipText}>Choose folder…</Text>
        </Chip>
      </View>
      {isPicking && <FolderPicker client={client} onCancel={() => setIsPicking(false)} onChoose={choose} />}
      {editing !== null && (
        <NewOutpostModal
          client={client}
          initial={editing}
          onCancel={() => setEditing(null)}
          onCreated={(outpost) => onChange(outpost.path)}
        />
      )}
    </View>
  );
}

/**
 * One choice in the outpost row: a pill that turns to parchment when chosen. A pill that only acts says nothing of
 * being chosen.
 */
function Chip({ children, isSelected, onPress }: { children: ReactNode; isSelected?: boolean; onPress: () => void }) {
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityRole="button"
      {...(isSelected !== undefined && { accessibilityState: { selected: isSelected } })}
      aria-pressed={isSelected}
      onPress={onPress}
      style={(state) => [
        local.chip,
        (state.pressed || isHovered(state)) && local.chipHovered,
        isSelected && local.chipSelected,
      ]}
    >
      {children}
    </Pressable>
  );
}

/**
 * Says a thread waits because its workspace folder is gone, with Retry
 * (workspace-attachment, Missing folder; Relocate is staged).
 */
export function MissingFolderNotice({
  client,
  isOwnCopy = false,
  path,
  threadId,
}: {
  client: ServiceClient;
  isOwnCopy?: boolean;
  path: string;
  threadId: ThreadId;
}) {
  const styles = useStyles();
  const retrying = useOwnerAction();
  const retry = () => void retrying.run(() => client.request({ _tag: "RetryThread", threadId }));
  return (
    <View style={styles.failure}>
      <Text style={styles.error}>
        {isOwnCopy ? `The own copy ${path} no longer exists.` : `The outpost folder ${path} no longer exists.`}
      </Text>
      <Text style={styles.muted}>Your messages wait. Put the folder back, then retry.</Text>
      <Pressable onPress={retry} style={styles.button}>
        <Text style={styles.buttonText}>Retry</Text>
      </Pressable>
      {retrying.error !== null && <Text style={styles.error}>{retrying.error}</Text>}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  chip: {
    alignItems: "center",
    backgroundColor: colors.control,
    borderColor: colors.edge,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipHovered: { backgroundColor: colors.controlHover },
  chipNew: { color: colors.highlight, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontStyle: "italic" },
  chipPlus: { color: colors.highlight, fontFamily: fonts.sans, fontSize: 18, lineHeight: 20 },
  chipSelected: { backgroundColor: colors.controlActive, borderColor: colors.highlight },
  chips: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chipText: { color: colors.onGround, fontFamily: fonts.sans, fontSize: fontSizes.base },
  chipTextSelected: { color: colors.text, fontWeight: "700" },
  label: { color: colors.onGround, fontFamily: fonts.sans, fontSize: fontSizes.md, marginRight: 4, opacity: 0.8 },
}));
