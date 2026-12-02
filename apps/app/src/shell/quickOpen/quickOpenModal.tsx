import { type ElementRef, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "../../foundation/theme";
import { StateBadge } from "../../ui/stateMarks";
import {
  captureQuickOpenFocus,
  clampQuickOpenIndex,
  isQuickOpenRowTarget,
  isQuickOpenSearchTarget,
  nextQuickOpenIndex,
  quickOpenKeyActionOf,
  trappedFocusIndex,
} from "./quickOpenKeys";
import {
  groupQuickOpenEntries,
  type QuickOpenEntry,
  type QuickOpenOtherHostRealm,
  type QuickOpenOutpostItem,
  type QuickOpenQuestItem,
  rankQuickOpen,
} from "./quickOpenRules";
import { useQuickOpenStyles } from "./quickOpenStyles";

const focusableSelector = 'a[href], button, input, textarea, select, [tabindex]:not([tabindex="-1"])';

/** Props for the Quick open modal and phone sheet. */
export type QuickOpenModalProps = {
  readonly currentRealmId: string;
  readonly isNarrow?: boolean;
  readonly isVisible: boolean;
  readonly onClose: () => void;
  readonly onOpenInSplit?: (entry: QuickOpenEntry) => void;
  readonly onSelect: (entry: QuickOpenEntry) => void;
  readonly otherHostRealms: readonly QuickOpenOtherHostRealm[];
  readonly outposts: readonly QuickOpenOutpostItem[];
  readonly quests: readonly QuickOpenQuestItem[];
  readonly recentQuestIds: readonly string[];
};

/** Renders the centered Quick open window on desktop or a full-screen sheet on narrow screens. */
export function QuickOpenModal({
  currentRealmId,
  isNarrow = false,
  isVisible,
  onClose,
  onOpenInSplit,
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

  const entries = useMemo(
    () => rankQuickOpen({ currentRealmId, otherHostRealms, outposts, query, quests, recentQuestIds }),
    [currentRealmId, otherHostRealms, outposts, query, quests, recentQuestIds],
  );
  const groups = useMemo(() => groupQuickOpenEntries(entries), [entries]);
  const indexById = useMemo(() => new Map(entries.map((entry, index) => [entry.id, index] as const)), [entries]);
  const boundedIndex = clampQuickOpenIndex(activeIndex, entries.length);

  useEffect(() => {
    if (!isVisible) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [isVisible]);

  const panel = useRef<ElementRef<typeof View>>(null);
  const searchInput = useRef<ElementRef<typeof TextInput>>(null);
  const results = useRef<ElementRef<typeof View>>(null);
  const activeRow = useRef<ElementRef<typeof View>>(null);
  const isKeyboardMove = useRef(false);
  const isRowFocusMove = useRef(false);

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
      if (action === null) return;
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
          nextQuickOpenIndex(clampQuickOpenIndex(current, entries.length), action === "next" ? 1 : -1, entries.length),
        );
        return;
      }
      const chosen = entries[boundedIndex];
      if (chosen === undefined) return;
      event.preventDefault();
      if (action === "openInSplit" && onOpenInSplit !== undefined) onOpenInSplit(chosen);
      else onSelect(chosen);
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [boundedIndex, entries, isVisible, onClose, onOpenInSplit, onSelect]);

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
            accessibilityLabel="Search quests, Outposts, Realms, and actions"
            onChangeText={(nextQuery) => {
              setQuery(nextQuery);
              setActiveIndex(0);
            }}
            onSubmitEditing={submitCurrent}
            placeholder="Search quests, Outposts, Realms, or actions…"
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
        <ScrollView keyboardShouldPersistTaps="handled" style={local.list}>
          <View ref={results}>
            {groups.length === 0 ? (
              <Text style={local.empty}>No matching quests, Outposts, Realms, or actions.</Text>
            ) : (
              groups.map((group) => (
                <View key={group.section} style={local.section}>
                  <Text style={local.sectionLabel}>{group.label}</Text>
                  {group.entries.map((entry) => {
                    const rowIndex = indexById.get(entry.id) ?? 0;
                    const isActive = rowIndex === boundedIndex;
                    return (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: isActive }}
                        key={entry.id}
                        onFocus={() => setActiveIndex(rowIndex)}
                        onHoverIn={() => setActiveIndex(rowIndex)}
                        onPress={() => onSelect(entry)}
                        ref={isActive ? activeRow : null}
                        style={({ pressed }) => [local.row, isActive && local.rowActive, pressed && local.rowPressed]}
                      >
                        <View style={local.rowText}>
                          <Text numberOfLines={1} style={[local.rowTitle, isActive && local.rowTitleActive]}>
                            {entry.title}
                          </Text>
                          {entry.subtitle !== null && (
                            <Text numberOfLines={1} style={local.rowSubtitle}>
                              {entry.subtitle}
                            </Text>
                          )}
                        </View>
                        {entry.realmName !== undefined && entry._tag === "Quest" && (
                          <View style={local.realmTag}>
                            <Text numberOfLines={1} style={local.realmTagText}>
                              {entry.realmName}
                            </Text>
                          </View>
                        )}
                        {entry.state !== undefined && <StateBadge state={entry.state} />}
                        {entry._tag === "Action" && <Text style={local.shortcut}>{entry.shortcut}</Text>}
                      </Pressable>
                    );
                  })}
                </View>
              ))
            )}
          </View>
        </ScrollView>
        {!isNarrow && (
          <View style={local.footer}>
            <Text style={local.footerHint}>Enter to open · ⌘Enter to open in a split · Esc to close</Text>
          </View>
        )}
      </View>
    </View>
  );
}
