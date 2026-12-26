import { type ElementRef, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "../../foundation/theme";
import { Backdrop } from "../../ui/backdrop";
import { SettingsIcon } from "../../ui/settingsIcons";
import { quickOpenActions } from "./quickOpenActions";
import { clampQuickOpenIndex, indexOnHoverOf } from "./quickOpenKeys";
import { QuickOpenRow } from "./quickOpenRow";
import {
  emptyResultsTextOf,
  groupQuickOpenEntries,
  keptIndexOf,
  type QuickOpenEntry,
  type QuickOpenErrandItem,
  type QuickOpenInput,
  type QuickOpenOtherHostRealm,
  type QuickOpenOutpostItem,
  type QuickOpenQuestItem,
  rankQuickOpen,
} from "./quickOpenRules";
import { shortcutPlatformOf } from "./quickOpenShortcuts";
import { useQuickOpenStyles } from "./quickOpenStyles";
import { useChooserEntry } from "./useChooserEntry";
import { useQuickOpenFocus } from "./useQuickOpenFocus";
import { useQuickOpenKeys } from "./useQuickOpenKeys";

/** Props for the Quick open modal and phone sheet. */
export type QuickOpenModalProps = {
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
  currentRealmId,
  errands,
  failure = null,
  isChoosingOutpost = false,
  isNarrow = false,
  isVisible,
  onClose,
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
      actions: quickOpenActions,
      currentRealmId,
      ...(errands !== undefined ? { errands } : {}),
      ...(isChoosingOutpost ? { isChoosingOutpost: true } : {}),
      otherHostRealms,
      outposts,
      query,
      quests,
      recentQuestIds,
    }),
    [currentRealmId, errands, isChoosingOutpost, otherHostRealms, outposts, query, quests, recentQuestIds],
  );
  const entries = useMemo(() => rankQuickOpen(input), [input]);
  const groups = useMemo(() => groupQuickOpenEntries(entries), [entries]);
  const indexById = useMemo(() => new Map(entries.map((entry, index) => [entry.id, index] as const)), [entries]);
  const boundedIndex = clampQuickOpenIndex(activeIndex, entries.length);

  // A quest that starts needing the owner while the field is empty must not slide the highlight to another row.
  // Empty as the ranker reads it: blanks ask for nothing.
  const isUnasked = query.trim() === "" && !isChoosingOutpost;
  const shownRef = useRef({ entries, isUnasked });
  if (shownRef.current.entries !== entries) {
    if (isUnasked && shownRef.current.isUnasked) {
      // The highlighted row is read within the list it was drawn in, which may have been the longer one.
      const highlighted = clampQuickOpenIndex(activeIndex, shownRef.current.entries.length);
      const kept = clampQuickOpenIndex(keptIndexOf(shownRef.current.entries, entries, highlighted), entries.length);
      if (kept !== boundedIndex) setActiveIndex(kept);
    }
    shownRef.current = { entries, isUnasked };
  }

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

  const activeRow = useRef<ElementRef<typeof View>>(null);
  const { isKeyboardMove, isRowFocusMove, panel, results, searchInput } = useQuickOpenKeys({
    boundedIndex,
    entries,
    input,
    isChoosingOutpost,
    isVisible,
    onClose,
    onSelect,
    platform,
    setActiveIndex,
  });
  useQuickOpenFocus({ activeRow, boundedIndex, isKeyboardMove, isRowFocusMove, isVisible, searchInput });
  // The chooser starts with an empty field, or the words that found its action would filter the Outposts away.
  // The focus goes back to the field because the action row that may hold it leaves the list.
  useChooserEntry(isChoosingOutpost, () => {
    setQuery("");
    onQueryChange?.("");
    searchInput.current?.focus();
  });

  if (!isVisible) return null;

  const submitCurrent = () => {
    const chosen = entries[boundedIndex];
    if (chosen !== undefined) onSelect(chosen);
  };

  return (
    <View style={[StyleSheet.absoluteFill, local.overlay, isNarrow ? local.overlayNarrow : local.overlayDesktop]}>
      {!isNarrow && <Backdrop label="Close Quick open" onPress={onClose} style={local.backdrop} />}
      <View
        accessibilityLabel="Quick open"
        aria-modal
        ref={panel}
        role="dialog"
        style={[local.panel, isNarrow ? local.panelNarrow : local.panelDesktop]}
      >
        <View style={local.searchBar}>
          <SettingsIcon name="search" size={16} tint={colors.textMuted} />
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
                : isNarrow
                  ? "Search quests or actions"
                  : "Search quests, errands, Outposts, Realms or actions"
            }
            placeholderTextColor={colors.placeholder}
            ref={searchInput}
            style={local.input}
            value={query}
          />
          {isNarrow ? (
            <Pressable accessibilityRole="button" onPress={onClose} style={local.cancelButton}>
              <Text style={local.cancelText}>Close</Text>
            </Pressable>
          ) : (
            // The backdrop is hidden from screen readers, so the window keeps a named button of its own.
            <Pressable
              accessibilityLabel="Close Quick open (Esc)"
              accessibilityRole="button"
              onPress={onClose}
              style={local.escapeButton}
            >
              <Text style={local.escapeText}>Esc</Text>
            </Pressable>
          )}
        </View>
        {failure !== null && (
          <Text accessibilityRole="alert" style={local.failure}>
            {failure}
          </Text>
        )}
        <ScrollView keyboardShouldPersistTaps="handled" style={isNarrow ? local.listNarrow : local.listDesktop}>
          {/* One list under one parent: a quest that changes section keeps its row, and the focus the row holds. */}
          <View ref={results} style={local.results}>
            {groups.length === 0 ? (
              <Text style={local.empty}>{emptyResultsTextOf(input)}</Text>
            ) : (
              groups.flatMap((group, groupIndex) => [
                <Text
                  key={`section:${group.section}`}
                  style={[local.sectionLabel, groupIndex > 0 && local.nextSection]}
                >
                  {group.label}
                </Text>,
                ...group.entries.map((entry) => {
                  const rowIndex = indexById.get(entry.id) ?? 0;
                  return (
                    <QuickOpenRow
                      entry={entry}
                      isActive={rowIndex === boundedIndex}
                      isKeyed={!isNarrow}
                      key={entry.id}
                      onActiveInstance={(instance) => {
                        activeRow.current = instance;
                      }}
                      onFocus={() => setActiveIndex(rowIndex)}
                      onHoverIn={() => {
                        const focused = typeof document === "undefined" ? null : document.activeElement;
                        setActiveIndex((current) =>
                          indexOnHoverOf({ current, focused, hovered: rowIndex, list: results.current }),
                        );
                      }}
                      onPress={() => onSelect(entry)}
                      platform={platform}
                    />
                  );
                }),
              ])
            )}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}
