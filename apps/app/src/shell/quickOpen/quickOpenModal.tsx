import { type ElementRef, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "../../foundation/theme";
import {
  captureQuickOpenFocus,
  clampQuickOpenIndex,
  isQuickOpenRowTarget,
  isQuickOpenSearchTarget,
  nextQuickOpenIndex,
  quickOpenKeyActionOf,
  trappedFocusIndex,
} from "./quickOpenKeys";
import { QuickOpenRow } from "./quickOpenRow";
import {
  groupQuickOpenEntries,
  offeredActionOf,
  type QuickOpenEntry,
  type QuickOpenErrandItem,
  type QuickOpenInput,
  type QuickOpenOtherHostRealm,
  type QuickOpenOutpostItem,
  type QuickOpenQuestItem,
  rankQuickOpen,
} from "./quickOpenRules";
import { quickOpenShortcutOf, quickOpenSplitLabelOf, shortcutPlatformOf } from "./quickOpenShortcuts";
import { useQuickOpenStyles } from "./quickOpenStyles";
import { useChooserEntry } from "./useChooserEntry";

const focusableSelector = 'a[href], button, input, textarea, select, [tabindex]:not([tabindex="-1"])';

/** Props for the Quick open modal and phone sheet. */
export type QuickOpenModalProps = {
  /** Whether the open quest has a closed pane to bring back. */
  readonly canReopenPane?: boolean;
  readonly currentRealmId: string;
  /** The errands the host found for the query, as rows of the current Realm's section. */
  readonly errands?: readonly QuickOpenErrandItem[];
  /** A refusal to report inside the window, such as a quest start the host refused; null shows nothing. */
  readonly failure?: string | null;
  /** Whether the list is the Outposts to start a quest in, after the "New quest in an Outpost" action. */
  readonly isChoosingOutpost?: boolean;
  readonly isNarrow?: boolean;
  readonly isVisible: boolean;
  readonly onClose: () => void;
  /** Opens the entry in a new split; while it is not given, the modifier key opens the entry as Enter does. */
  readonly onOpenInSplit?: (entry: QuickOpenEntry) => void;
  /** Reports the field's text, so the host can search the Realm's errands with it. */
  readonly onQueryChange?: (query: string) => void;
  readonly onSelect: (entry: QuickOpenEntry) => void;
  readonly otherHostRealms: readonly QuickOpenOtherHostRealm[];
  readonly outposts: readonly QuickOpenOutpostItem[];
  readonly quests: readonly QuickOpenQuestItem[];
  readonly recentQuestIds: readonly string[];
};

/** Renders the centered Quick open window on desktop or a full-screen sheet on narrow screens. */
export function QuickOpenModal({
  canReopenPane = false,
  currentRealmId,
  errands,
  failure = null,
  isChoosingOutpost = false,
  isNarrow = false,
  isVisible,
  onClose,
  onOpenInSplit,
  onQueryChange,
  onSelect,
  otherHostRealms,
  outposts,
  quests,
  recentQuestIds,
}: QuickOpenModalProps) {
  const { colors } = useTheme();
  const local = useQuickOpenStyles();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const platform = useMemo(shortcutPlatformOf, []);

  const input = useMemo<QuickOpenInput>(
    () => ({
      canReopenPane,
      currentRealmId,
      ...(errands !== undefined ? { errands } : {}),
      ...(isChoosingOutpost ? { isChoosingOutpost: true } : {}),
      otherHostRealms,
      outposts,
      query,
      quests,
      recentQuestIds,
    }),
    [
      canReopenPane,
      currentRealmId,
      errands,
      isChoosingOutpost,
      otherHostRealms,
      outposts,
      query,
      quests,
      recentQuestIds,
    ],
  );
  const entries = useMemo(() => rankQuickOpen(input), [input]);
  const groups = useMemo(() => groupQuickOpenEntries(entries), [entries]);
  const indexById = useMemo(() => new Map(entries.map((entry, index) => [entry.id, index] as const)), [entries]);
  const boundedIndex = clampQuickOpenIndex(activeIndex, entries.length);

  // The window's own query goes with it, and so does the one the parent mirrors, or reopening searches the stale text.
  useEffect(() => {
    if (!isVisible) {
      setQuery("");
      onQueryChange?.("");
      setActiveIndex(0);
    }
  }, [isVisible, onQueryChange]);

  // Entering or leaving the Outpost chooser starts the highlight back at the first row, before the list is drawn.
  const lastModeRef = useRef(isChoosingOutpost);
  if (lastModeRef.current !== isChoosingOutpost) {
    lastModeRef.current = isChoosingOutpost;
    setActiveIndex(0);
  }

  const panel = useRef<ElementRef<typeof View>>(null);
  const searchInput = useRef<ElementRef<typeof TextInput>>(null);
  const results = useRef<ElementRef<typeof View>>(null);
  const activeRow = useRef<ElementRef<typeof View>>(null);
  const isKeyboardMove = useRef(false);
  const isRowFocusMove = useRef(false);

  // The chooser starts with an empty field, or the words that found its action would filter the Outposts away.
  // The focus goes back to the field because the action row that may hold it leaves the list.
  useChooserEntry(isChoosingOutpost, () => {
    setQuery("");
    onQueryChange?.("");
    searchInput.current?.focus();
  });

  // On web, listened to in the capture phase so search field keys are seen before react-native-web stops propagation.
  // Enter is scoped to the search input so focused buttons and rows keep their own activation behavior.
  useEffect(() => {
    if (!isVisible || Platform.OS !== "web" || typeof window === "undefined") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        const element = panel.current as unknown as HTMLElement | null;
        const focusables = Array.from(element?.querySelectorAll<HTMLElement>(focusableSelector) ?? []);
        const focused = focusables.indexOf(document.activeElement as HTMLElement);
        const target = trappedFocusIndex(focused, focusables.length, event.shiftKey);
        if (target === null) return;
        event.preventDefault();
        focusables[target]?.focus();
        return;
      }
      const action = quickOpenKeyActionOf(
        event,
        onOpenInSplit !== undefined,
        isQuickOpenSearchTarget(event.target, searchInput.current),
      );
      if (action !== null) {
        if (action === "close") {
          event.preventDefault();
          onClose();
          return;
        }
        if (action === "next" || action === "previous") {
          event.preventDefault();
          isKeyboardMove.current = true;
          isRowFocusMove.current = isQuickOpenRowTarget(event.target, results.current);
          setActiveIndex((current) =>
            nextQuickOpenIndex(
              clampQuickOpenIndex(current, entries.length),
              action === "next" ? 1 : -1,
              entries.length,
            ),
          );
          return;
        }
        const chosen = entries[boundedIndex];
        if (chosen === undefined) return;
        event.preventDefault();
        if (action === "openInSplit" && onOpenInSplit !== undefined) onOpenInSplit(chosen);
        else onSelect(chosen);
        return;
      }
      // An action's chord runs the action at once while the window is open, unless an Outpost is being chosen.
      const shortcut = quickOpenShortcutOf(event, platform);
      if (shortcut === null || shortcut === "quick-open" || isChoosingOutpost) return;
      const chosen = offeredActionOf(input, shortcut);
      if (chosen === null) return;
      event.preventDefault();
      onSelect(chosen);
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [boundedIndex, entries, input, isChoosingOutpost, isVisible, onClose, onOpenInSplit, onSelect, platform]);

  // Capture the trigger before focusing the search input so closing Quick open restores prior focus.
  useEffect(() => {
    if (!isVisible) return;
    if (Platform.OS !== "web" || typeof document === "undefined") {
      searchInput.current?.focus();
      return;
    }
    return captureQuickOpenFocus(document.activeElement, searchInput.current);
  }, [isVisible]);

  // A row chosen with the arrow keys is scrolled into view; the list keeps its place while the row is already seen.
  // Arrows pressed on a row take the focus to the new one, so Enter never opens another row than the highlighted one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the active row moved, which the ref does not show.
  useEffect(() => {
    if (!isKeyboardMove.current) return;
    isKeyboardMove.current = false;
    const row = activeRow.current as unknown as HTMLElement | null;
    if (isRowFocusMove.current) row?.focus();
    row?.scrollIntoView?.({ block: "nearest" });
  }, [boundedIndex]);

  if (!isVisible) return null;

  const submitCurrent = () => {
    const chosen = entries[boundedIndex];
    if (chosen !== undefined) onSelect(chosen);
  };
  const openHint = onOpenInSplit !== undefined ? ` · ${quickOpenSplitLabelOf(platform)} splits an errand` : "";

  return (
    <View style={[StyleSheet.absoluteFill, local.overlay, isNarrow ? local.overlayNarrow : local.overlayDesktop]}>
      {!isNarrow && (
        <Pressable
          accessibilityLabel="Close Quick open"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, local.backdrop]}
        />
      )}
      <View
        accessibilityLabel="Quick open"
        aria-modal
        ref={panel}
        role="dialog"
        style={[local.panel, isNarrow ? local.panelNarrow : local.panelDesktop]}
      >
        <View style={local.searchBar}>
          <TextInput
            accessibilityLabel="Search quests, errands, Outposts, Realms, and actions"
            onChangeText={(nextQuery) => {
              setQuery(nextQuery);
              setActiveIndex(0);
              onQueryChange?.(nextQuery);
            }}
            onSubmitEditing={submitCurrent}
            placeholder={
              isChoosingOutpost
                ? "Choose the Outpost for the new quest…"
                : "Search quests, errands, Outposts, Realms, or actions…"
            }
            placeholderTextColor={colors.placeholder}
            ref={searchInput}
            style={local.input}
            value={query}
          />
          {isNarrow && (
            <Pressable accessibilityRole="button" onPress={onClose} style={local.cancelButton}>
              <Text style={local.cancelText}>Close</Text>
            </Pressable>
          )}
        </View>
        {failure !== null && (
          <Text accessibilityRole="alert" style={local.failure}>
            {failure}
          </Text>
        )}
        <ScrollView keyboardShouldPersistTaps="handled" style={local.list}>
          <View ref={results}>
            {groups.length === 0 ? (
              <Text style={local.empty}>
                {isChoosingOutpost
                  ? "This Realm has no Outposts."
                  : "No matching quests, errands, Outposts, Realms, or actions."}
              </Text>
            ) : (
              groups.map((group) => (
                <View key={group.section} style={local.section}>
                  <Text style={local.sectionLabel}>{group.label}</Text>
                  {group.entries.map((entry) => {
                    const rowIndex = indexById.get(entry.id) ?? 0;
                    const isActive = rowIndex === boundedIndex;
                    return (
                      <QuickOpenRow
                        entry={entry}
                        isActive={isActive}
                        key={entry.id}
                        onActiveInstance={(instance) => {
                          activeRow.current = instance;
                        }}
                        onFocus={() => setActiveIndex(rowIndex)}
                        onHoverIn={() => setActiveIndex(rowIndex)}
                        onPress={() => onSelect(entry)}
                        platform={platform}
                      />
                    );
                  })}
                </View>
              ))
            )}
          </View>
        </ScrollView>
        {!isNarrow && (
          <View style={local.footer}>
            <Text style={local.footerHint}>{`Enter to open${openHint} · Esc to close`}</Text>
          </View>
        )}
      </View>
    </View>
  );
}
