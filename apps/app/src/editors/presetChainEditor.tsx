import type { HarnessList, Tier } from "@outlore/contracts";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { Button } from "../ui/button";
import { FoldGroup } from "../ui/fold";
import { chainOf, footerOf, stackOf } from "./presetChain";
import { ChainRows } from "./presetChainRows";
import { PresetNameForm } from "./presetNameForm";
import { PresetOverwrite } from "./presetOverwrite";
import { isSameStack } from "./presets";
import type { Runner } from "./runner";
import { useDraftStack } from "./useDraftStack";

/**
 * A companion's whole stack as one ordered chain of rows, the first marked Primary: each row is named by its model and
 * what runs it, unfolds to the pickers, and moves by its grip or its menu.
 * Changes stay in a draft until Overwrite sends the whole stack to `onSave`; Discard puts the saved stack back;
 * leaving without either keeps the draft with the caller.
 */
export function PresetChainEditor({
  client,
  harnesses,
  initial = null,
  isHeadingShown = true,
  isNew = false,
  isPrimaryAccountShown = true,
  isSaving = false,
  name,
  onDiscard,
  onDraft,
  onSave,
  onSaveAs,
  stack,
}: {
  client?: ServiceClient;
  harnesses: HarnessList | null;
  /** A draft kept from before, which the editor starts on while the saved stack is still the one it began from. */
  initial?: Tier | null;
  /** Whether the chain names itself, where nothing above it already does. */
  isHeadingShown?: boolean;
  /** Whether the stack is a companion not saved yet: it can only be saved under a name or discarded. */
  isNew?: boolean;
  /** Whether the primary row can choose its account; the Workshop's Default primary has none, while its backups still can. */
  isPrimaryAccountShown?: boolean;
  /** Whether a save of this companion is currently in flight in the preset session, keeping the editor locked until it settles. */
  isSaving?: boolean;
  /** What the companion is called, for the Overwrite button and question. */
  name: string;
  /** What Discard does for a new companion, which has no saved stack to go back to. */
  onDiscard?: () => void;
  /** Tells the list about the draft as it changes, so it can preview it unsaved; null once it is saved or discarded. */
  onDraft?: (stack: Tier | null) => void;
  /** Replaces the saved stack with the whole draft; omitted when the caller cannot overwrite a preset. */
  onSave?: (stack: Tier) => Promise<unknown>;
  /** Saves the draft as a new companion under a name, dropping whatever the caller kept of the draft. */
  onSaveAs?: (name: string, stack: Tier) => Promise<unknown>;
  stack: Tier;
}) {
  const local = useLocalStyles();
  const { discard, edit, isChanged, shown } = useDraftStack(stack, initial);
  const chain = chainOf(shown);
  const change = (next: ReadonlyArray<Runner>) => {
    if (isSaving) return;
    const nextStack = stackOf(next);
    if (nextStack === null) return;
    edit(nextStack);
    onDraft?.(isSameStack(nextStack, stack) ? null : nextStack);
  };
  const discardDraft = () => {
    if (isSaving) return;
    discard();
    onDraft?.(null);
    onDiscard?.();
  };
  const footer = footerOf({
    canOverwrite: onSave !== undefined,
    canSaveAs: onSaveAs !== undefined,
    isChanged,
    isNew,
  });
  const isActionDisabled = isSaving || !footer.isDirty;
  return (
    <FoldGroup initial={null}>
      <View style={local.body}>
        <View style={local.sectionHeader}>
          {isHeadingShown && <Text style={local.sectionLabel}>Order of use</Text>}
          <Text style={local.helper}>
            The first one answers. If a turn fails, the next one that differs takes over with the whole conversation.
          </Text>
        </View>
        <ChainRows
          chain={chain}
          client={client}
          harnesses={harnesses}
          isDisabled={isSaving}
          isPrimaryAccountShown={isPrimaryAccountShown}
          onChange={change}
        />
        <View style={local.footer}>
          <View style={local.footerRow}>
            <Text style={local.status}>{footer.status}</Text>
            <View style={local.footerActions}>
              <Button isDisabled={isActionDisabled} isPrimary={false} label="Discard" onPress={discardDraft} />
              {onSaveAs !== undefined && footer.canSaveAs && (
                <PresetNameForm
                  isDisabled={isActionDisabled}
                  label="Save as new"
                  onSave={async (nextName) => {
                    if (isSaving) return;
                    await onSaveAs(nextName, shown);
                    // Not through `onDraft`, which would still name the preset as it was called before a rename.
                    discard();
                  }}
                />
              )}
            </View>
          </View>
          {footer.canOverwrite && onSave !== undefined && (
            <View style={local.overwriteRow}>
              <PresetOverwrite
                isDisabled={isActionDisabled}
                isPrimary={true}
                name={name}
                onOverwrite={async () => {
                  if (isSaving) return;
                  await onSave(shown);
                  onDraft?.(null);
                }}
              />
            </View>
          )}
        </View>
      </View>
    </FoldGroup>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  body: { gap: 12 },
  footer: { borderColor: colors.border, borderTopWidth: 1, gap: 10, paddingTop: 12 },
  // A name form opened here, with a long refusal under it, stays inside the column.
  footerActions: {
    alignItems: "center",
    flexDirection: "row",
    flexShrink: 1,
    flexWrap: "wrap",
    gap: 8,
    maxWidth: "100%",
  },
  footerRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  helper: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, lineHeight: 18 },
  overwriteRow: { alignItems: "flex-start" },
  sectionHeader: { gap: 4 },
  sectionLabel: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "700" },
  status: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
}));
