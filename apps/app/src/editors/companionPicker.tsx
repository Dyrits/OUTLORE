import { type ReactElement, useContext, useEffect, useId, useState, useSyncExternalStore } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import type { CompanionPickerProps } from "../foundation/companionPickerProps";
import { effortName, runnerSummaryOf } from "../foundation/formatting";
import { statusBarInset } from "../foundation/native/statusBarInset";
import { CompanionDockActions, CompanionTabOf, useHasSidebar } from "../foundation/shellContext";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { Backdrop } from "../ui/backdrop";
import { Fold, FoldGroup } from "../ui/fold";
import { ProviderMark } from "../ui/providerMarks";
import { accountModelLabelOf } from "./accountModels";
import { CompanionBody } from "./companionBody";
import { chainLabelOf } from "./presetChain";
import { PresetChooser } from "./presetChooser";
import { ThreadPresetCard } from "./presetEditor";
import { entriesOf } from "./presetEntries";
import { createPresetSession, threadPresetKeys } from "./presetSession";
import { presetChangeOf } from "./presets";
import { useModelMenu } from "./useModelMenu";

/** The width of the picker's panel in a window with no right-hand column to hold it: a mini sidebar. */
const miniWidth = 288;

/**
 * The Companions tab: the saved presets as tiles, with "+ Add a companion", then the order of use of the selected one
 * (or of a new or unsaved companion draft).
 */
export function CompanionPanel({ onClose, ...props }: CompanionPickerProps & { onClose?: () => void }) {
  const local = useLocalStyles();
  const { extra, panel, ...picker } = props;
  const { presetChoice = null } = picker;
  const backups = presetChoice?.backups;
  const [session] = useState(() => createPresetSession(threadPresetKeys));
  const state = useSyncExternalStore(session.subscribe, session.get, session.get);
  useEffect(() => session.attach(), [session]);
  const stack =
    backups == null
      ? null
      : { accountId: props.accountId, backups, effort: props.effort, harness: props.harness, model: props.model };
  const presets = presetChoice?.presets ?? [];
  const entries = entriesOf(presets, stack);
  const chosen = entries.find((entry) => entry.isChosen)?.preset;
  session.follow(chosen?.name ?? "current");
  if (presetChoice !== null && presetChoice.onEdit !== undefined) {
    session.bind({
      applied: ({ name, stack: nextStack }) =>
        presetChoice.onPreset({ backups: nextStack.backups, name, runner: nextStack }),
      send: presetChoice.onEdit,
    });
  }
  const drafts = session.liveDrafts((name) => {
    const found = presets.find((preset) => preset.name === name);
    return found === undefined ? null : presetChangeOf(found);
  });
  const canEdit = presetChoice?.onEdit !== undefined;
  const hasList = presetChoice !== null && (entries.length > 0 || canEdit);
  return (
    <View style={[local.body, panel !== undefined && local.bodyOfPanel]}>
      {onClose !== undefined && (
        <View style={local.title}>
          <Text style={local.titleText}>Companions</Text>
          <Pressable accessibilityLabel="Close the menu" accessibilityRole="button" onPress={onClose}>
            <Text style={local.titleClose}>✕</Text>
          </Pressable>
        </View>
      )}
      <ScrollView contentContainerStyle={local.stack} style={local.scroll}>
        {panel ??
          (presetChoice !== null && stack !== null ? (
            <>
              {hasList && (
                <View style={local.presets}>
                  <Text accessibilityRole="header" style={local.heading}>
                    Presets
                  </Text>
                  <PresetChooser
                    drafts={drafts}
                    entries={entries}
                    harnesses={props.harnesses}
                    isAdding={state.isAdding}
                    isTiles={true}
                    onPreset={(preset) => {
                      session.select(preset.name);
                      presetChoice.onPreset(preset);
                    }}
                    {...(canEdit ? { onAdd: () => session.startAdd() } : {})}
                  />
                </View>
              )}
              <View style={local.details}>
                <ThreadPresetCard
                  canEdit={canEdit}
                  chosen={chosen}
                  drafts={drafts}
                  harnesses={props.harnesses}
                  isAdding={state.isAdding}
                  session={session}
                  stack={stack}
                />
              </View>
            </>
          ) : (
            <FoldGroup initial="main">
              <View style={local.details}>
                <Fold
                  harness={picker.harness}
                  id="main"
                  summary={runnerSummaryOf(picker.harnesses, picker)}
                  title={chainLabelOf(picker.harnesses, picker)}
                >
                  <CompanionBody {...picker} />
                </Fold>
                {extra}
              </View>
            </FoldGroup>
          ))}
      </ScrollView>
    </View>
  );
}

/**
 * One button for a whole runner, as in a composer: the harness's logo, the Companion, and the effort. In a window with
 * a right-hand column it opens that column on its Companion tab, beside the quest's tab, and hands it the picker's
 * state; in a narrow window, with no such column, it opens the picker as a panel over the window's right edge.
 */
export function CompanionPicker({
  isTabOpen = false,
  onDismiss,
  onOpenTab,
  rank = 0,
  trigger,
  ...props
}: CompanionPickerProps & {
  /** Whether the composer's own pane shows the Companions tab; the button is then selected, and pressing it leaves. */
  isTabOpen?: boolean;
  /** Runs when the narrow overlay is closed by its button, backdrop, or native dismiss. */
  onDismiss?: (() => void) | undefined;
  /** Opens the Companions tab in the composer’s own pane, or leaves it when it is shown. */
  onOpenTab?: (() => void) | undefined;
  rank?: number;
  /** Another control in place of the runner button, such as a card's "Change"; it opens and closes the same tab. */
  trigger?: (control: { isOpen: boolean; onPress: () => void }) => ReactElement;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { harness, harnesses, model } = props;
  const id = useId();
  const dock = useContext(CompanionDockActions);
  const shownFor = useContext(CompanionTabOf);
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);
  const { publish, register, unregister } = dock ?? {};
  useEffect(() => {
    register?.(id);
    return () => unregister?.(id);
  }, [id, register, unregister]);
  // After every render, so the tab shows the runner as it is now.
  useEffect(() => publish?.(id, props, rank));
  const isOpen = onOpenTab !== undefined ? isTabOpen : dock === null ? isOverlayOpen : shownFor === id;
  // The model's label is the account's own: an API key account names its models itself.
  const currentLabel = accountModelLabelOf(harnesses, harness, props.accountId, model);
  const hasSidebar = useHasSidebar();
  const openTab = onOpenTab ?? (() => (dock === null ? setIsOverlayOpen(!isOverlayOpen) : dock.open(id)));
  const menu = useModelMenu(props, trigger !== undefined, openTab);
  // With the Companions view already open, the button leaves it.
  const press = menu.isOffered && !isOpen ? menu.open : openTab;
  const closeOverlay = () => {
    setIsOverlayOpen(false);
    onDismiss?.();
  };
  return (
    <View style={[styles.menu, trigger === undefined ? styles.menuShrinks : local.triggerFrame]}>
      {trigger === undefined ? (
        <Pressable
          // The words on the button come first, so that saying them reaches it.
          accessibilityLabel={`${currentLabel} ${effortName(props.effort)}, Companion (model)`}
          accessibilityRole="button"
          aria-expanded={isOpen || menu.isOpen}
          onPress={press}
          ref={menu.button}
          style={[styles.menuButton, local.trigger, (isOpen || menu.isOpen) && styles.menuButtonOpen]}
        >
          <ProviderMark harness={harness} size={14} />
          <Text numberOfLines={1} style={local.triggerText}>
            {currentLabel}
          </Text>
          {/* The effort is always named, so a Default effort still shows the picker sets one. */}
          <Text style={local.triggerEffort}>{effortName(props.effort)}</Text>
          <Text style={styles.menuCaret}>⌄</Text>
        </Pressable>
      ) : (
        trigger({ isOpen, onPress: press })
      )}
      {menu.layer}
      {dock === null && onOpenTab === undefined && (
        <Modal
          accessibilityLabel="Companions"
          animationType="none"
          onRequestClose={closeOverlay}
          transparent
          visible={isOverlayOpen}
        >
          <Backdrop label="Close the menu" onPress={closeOverlay} />
          <View style={[local.overlay, !hasSidebar && local.overlayPhone]}>
            <CompanionPanel {...props} onClose={closeOverlay} />
          </View>
        </Modal>
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  body: { backgroundColor: colors.page, flex: 1, gap: 8, padding: 12 },
  // A panel of its own starts with tabs, which sit closer to the column's.
  bodyOfPanel: { paddingTop: 6 },
  details: { gap: 12 },
  heading: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "700" },
  // A narrow window's stand-in for the column: a panel over the right edge, below the top bar.
  overlay: {
    borderColor: colors.border,
    borderLeftWidth: 1,
    bottom: 0,
    position: "absolute",
    right: 0,
    top: 40,
    width: miniWidth,
  },
  // A phone has no room beside a mini sidebar: the panel takes its whole width, so a model's name is read in full.
  // Below Android's status bar, which a modal draws under.
  overlayPhone: { borderLeftWidth: 0, left: 0, top: statusBarInset, width: "auto" },
  presets: { gap: 8 },
  scroll: { flex: 1 },
  stack: { gap: 20 },
  title: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  titleClose: { color: colors.textMuted, fontSize: fontSizes.md, paddingHorizontal: 4 },
  titleText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  trigger: { gap: 6 },
  triggerEffort: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  // A control of the caller's own may fill the frame it is placed in.
  triggerFrame: { flexGrow: 1 },
  triggerText: {
    color: colors.textSecondary,
    flexShrink: 1,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    fontWeight: "500",
  },
}));
