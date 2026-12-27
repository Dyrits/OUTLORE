import type { HarnessList, Tier } from "@outlore/contracts";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { fontSizes, makeThemedStyles, outlineOf } from "../foundation/theme";
import { PresetChainEditor } from "./presetChainEditor";
import { ownValue } from "./presetDrafts";
import { PresetManagement } from "./presetManagement";
import { addLockKey, type PresetSession } from "./presetSession";
import { type Preset, presetChangeOf } from "./presets";

/** The header row of a companion editor: its name at the left, a few words after it, and optional actions at the right. */
export function DetailsHeader({
  action,
  isBare = false,
  note,
  title,
}: {
  action?: ReactNode;
  /** Without the rule under it, above a chain that stands on the page. */
  isBare?: boolean;
  note?: string | undefined;
  title: string;
}) {
  const local = useLocalStyles();
  return (
    <View style={[local.header, isBare && local.headerBare]}>
      <View style={local.words}>
        <Text numberOfLines={1} style={[local.title, isBare && local.titleBare]}>
          {title}
        </Text>
        {note !== undefined && (
          <Text numberOfLines={1} style={local.note}>
            {note}
          </Text>
        )}
      </View>
      {action}
    </View>
  );
}

/**
 * A companion's editor: a header with its name and optional Rename/Delete actions, then the chain editor, in a card.
 * Bare, as on a thread's Companions tab, it stands on the page and is headed "Order of use" with the name after it, so
 * that Rename and Delete read as that preset's.
 */
export function PresetEditor({
  harnesses,
  initial = null,
  isBare = false,
  isNew = false,
  isSaving = false,
  management,
  name,
  onDiscard,
  onDraft,
  onSave,
  onSaveAs,
  stack,
}: {
  harnesses: HarnessList | null;
  isBare?: boolean;
  /** The draft kept from an earlier visit to this companion. */
  initial?: Tier | null;
  /** Whether the stack is a new or unsaved companion. */
  isNew?: boolean;
  /** Whether a save of this companion is in flight, keeping the editor locked until it settles. */
  isSaving?: boolean;
  /** Rename and Delete for a saved companion, when the surface can offer them. */
  management?: { onDelete: () => Promise<unknown>; onRename: (nextName: string) => Promise<unknown> };
  name: string;
  onDiscard?: () => void;
  onDraft?: (stack: Tier | null) => void;
  onSave?: (stack: Tier) => Promise<unknown>;
  onSaveAs?: (name: string, stack: Tier) => Promise<unknown>;
  stack: Tier;
}) {
  const local = useLocalStyles();
  return (
    <View style={isBare ? local.bare : local.card}>
      <DetailsHeader
        action={management !== undefined ? <PresetManagement name={name} {...management} /> : null}
        isBare={isBare}
        note={isBare ? name : undefined}
        title={isBare ? "Order of use" : name}
      />
      <PresetChainEditor
        harnesses={harnesses}
        initial={initial}
        isHeadingShown={!isBare}
        isNew={isNew}
        isSaving={isSaving}
        name={name}
        stack={stack}
        {...(onDiscard === undefined ? {} : { onDiscard })}
        {...(onDraft === undefined ? {} : { onDraft })}
        {...(onSave === undefined ? {} : { onSave })}
        {...(onSaveAs === undefined ? {} : { onSaveAs })}
      />
    </View>
  );
}

/** Chooses which companion editor card a thread's Companions tab draws: a new draft, the selected preset, or an unsaved stack. */
export function ThreadPresetCard({
  canEdit,
  chosen,
  drafts,
  harnesses,
  isAdding,
  session,
  stack,
}: {
  canEdit: boolean;
  chosen: Preset | undefined;
  drafts: Readonly<Record<string, Tier>>;
  harnesses: HarnessList | null;
  isAdding: boolean;
  session: PresetSession<string>;
  stack: Tier;
}) {
  if (isAdding) {
    return (
      <PresetEditor
        harnesses={harnesses}
        isBare={true}
        isNew={true}
        isSaving={session.isSaving(addLockKey)}
        key="new-companion"
        name="New companion"
        onDiscard={session.cancelAdd}
        stack={stack}
        {...(canEdit ? { onSaveAs: (nextName, nextStack) => session.saveAs(nextName, nextStack) } : {})}
      />
    );
  }
  if (chosen === undefined) {
    return (
      <PresetEditor
        harnesses={harnesses}
        isBare={true}
        isNew={true}
        isSaving={session.isSaving("current")}
        key="current-companion"
        name="Current companion"
        stack={stack}
        {...(canEdit
          ? { onSaveAs: (nextName, nextStack) => session.saveAs(nextName, nextStack, null, "current") }
          : {})}
      />
    );
  }
  const saved = presetChangeOf(chosen);
  return (
    <PresetEditor
      harnesses={harnesses}
      initial={ownValue(drafts, chosen.name)}
      isBare={true}
      isSaving={session.isSaving(chosen.name)}
      key={chosen.name}
      name={chosen.name}
      onDraft={(next) => session.keep(chosen.name, saved, next)}
      stack={saved}
      {...(canEdit
        ? {
            management: {
              onDelete: () => session.remove(chosen.name, chosen.name),
              onRename: (nextName) => session.rename(chosen.name, chosen.name, nextName),
            },
            onSave: (nextStack) => session.overwrite(chosen.name, chosen.name, nextStack),
            onSaveAs: (nextName, nextStack) => session.saveAs(nextName, nextStack, chosen.name),
          }
        : {})}
    />
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    bare: { gap: 10 },
    card: {
      ...outline,
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      gap: 12,
      padding: 16,
    },
    header: {
      alignItems: "center",
      borderBottomWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      justifyContent: "space-between",
      minHeight: 34,
      paddingBottom: 12,
    },
    headerBare: { borderBottomWidth: 0, minHeight: 0, paddingBottom: 0 },
    // A preset's name may run to 80 characters: it is cut short, not the heading before it.
    note: { color: colors.textMuted, flexShrink: 1, fontFamily: fonts.sans, fontSize: fontSizes.sm, minWidth: 0 },
    title: { color: colors.text, flexShrink: 1, fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "700" },
    titleBare: { flexShrink: 0, fontSize: fontSizes.md },
    words: { alignItems: "baseline", flexDirection: "row", flexShrink: 1, gap: 8, maxWidth: "100%", minWidth: 0 },
  };
});
