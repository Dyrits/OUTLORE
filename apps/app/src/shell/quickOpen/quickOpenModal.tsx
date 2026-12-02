import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { fontSizes, fonts, makeThemedStyles, radii, useTheme } from "../../foundation/theme";
import { handCursor } from "../../ui/pointer";
import { StateBadge } from "../../ui/stateMarks";
import {
  groupQuickOpenEntries,
  nextQuickOpenIndex,
  type QuickOpenEntry,
  type QuickOpenOtherHostRealm,
  type QuickOpenOutpostItem,
  type QuickOpenQuestItem,
  rankQuickOpen,
} from "./quickOpenRules";

/** Props for the Quick open modal and phone sheet. */
export type QuickOpenModalProps = {
  readonly currentRealmId: string;
  readonly isNarrow?: boolean;
  readonly onClose: () => void;
  readonly onOpenInSplit?: (entry: QuickOpenEntry) => void;
  readonly onSelect: (entry: QuickOpenEntry) => void;
  readonly otherHostRealms: readonly QuickOpenOtherHostRealm[];
  readonly outposts: readonly QuickOpenOutpostItem[];
  readonly quests: readonly QuickOpenQuestItem[];
  readonly recentQuestIds: readonly string[];
  readonly visible: boolean;
};

/** Renders the centered Quick open window on desktop or a full-screen sheet on narrow screens. */
export function QuickOpenModal({
  currentRealmId,
  isNarrow = false,
  onClose,
  onOpenInSplit,
  onSelect,
  otherHostRealms,
  outposts,
  quests,
  recentQuestIds,
  visible,
}: QuickOpenModalProps) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const entries = useMemo(
    () => rankQuickOpen({ currentRealmId, otherHostRealms, outposts, query, quests, recentQuestIds }),
    [currentRealmId, otherHostRealms, outposts, query, quests, recentQuestIds],
  );
  const groups = useMemo(() => groupQuickOpenEntries(entries), [entries]);
  const indexById = useMemo(() => new Map(entries.map((entry, index) => [entry.id, index] as const)), [entries]);
  const boundedIndex = entries.length === 0 ? 0 : Math.min(activeIndex, entries.length - 1);

  useEffect(() => {
    if (!visible) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || Platform.OS !== "web" || typeof window === "undefined") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) => nextQuickOpenIndex(current, 1, entries.length));
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((current) => nextQuickOpenIndex(current, -1, entries.length));
        return;
      }
      if (event.key === "Enter") {
        const chosen = entries[boundedIndex];
        if (chosen === undefined) return;
        event.preventDefault();
        if ((event.metaKey || event.ctrlKey) && onOpenInSplit !== undefined) {
          onOpenInSplit(chosen);
        } else {
          onSelect(chosen);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [boundedIndex, entries, onClose, onOpenInSplit, onSelect, visible]);

  if (!visible) return null;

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
      <View accessibilityLabel="Quick open" style={[local.panel, isNarrow ? local.panelNarrow : local.panelDesktop]}>
        <View style={local.searchBar}>
          <TextInput
            accessibilityLabel="Search quests, Outposts, Realms, and actions"
            autoFocus
            onChangeText={(nextQuery) => {
              setQuery(nextQuery);
              setActiveIndex(0);
            }}
            onSubmitEditing={submitCurrent}
            placeholder="Search quests, Outposts, Realms, or actions…"
            placeholderTextColor={colors.placeholder}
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
                      onHoverIn={() => setActiveIndex(rowIndex)}
                      onPress={() => onSelect(entry)}
                      style={({ pressed }) => [local.row, isActive && local.rowActive, pressed && local.rowPressed]}
                    >
                      <View style={local.rowText}>
                        <Text numberOfLines={1} style={[local.rowTitle, isActive && local.rowTitleActive]}>
                          {entry.title}
                        </Text>
                        <Text numberOfLines={1} style={local.rowSubtitle}>
                          {entry.subtitle}
                        </Text>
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

const useLocalStyles = makeThemedStyles((colors) => ({
  backdrop: { backgroundColor: colors.shadow, opacity: 0.45 },
  cancelButton: { paddingHorizontal: 10, paddingVertical: 6, ...handCursor },
  cancelText: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
  empty: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md, padding: 20, textAlign: "center" },
  footer: { borderColor: colors.border, borderTopWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  footerHint: { color: colors.textDim, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  input: {
    color: colors.text,
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: fontSizes.base,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  list: { flexGrow: 0, maxHeight: 420 },
  overlay: { zIndex: 40 },
  overlayDesktop: { alignItems: "center", justifyContent: "flex-start", paddingHorizontal: 16, paddingTop: 72 },
  overlayNarrow: { backgroundColor: colors.canvas },
  panel: { backgroundColor: colors.canvas, overflow: "hidden", width: "100%" },
  panelDesktop: { borderColor: colors.edge, borderRadius: radii.xl, borderWidth: 1, maxWidth: 580 },
  panelNarrow: { flex: 1 },
  realmTag: {
    backgroundColor: colors.control,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    maxWidth: 140,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  realmTagText: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  row: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 10,
    marginHorizontal: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    ...handCursor,
  },
  rowActive: { backgroundColor: colors.accentSoft },
  rowPressed: { backgroundColor: colors.controlActive },
  rowSubtitle: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  rowText: { flex: 1, gap: 2, minWidth: 0 },
  rowTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "500" },
  rowTitleActive: { color: colors.accentText, fontWeight: "600" },
  searchBar: { alignItems: "center", borderBottomWidth: 1, borderColor: colors.border, flexDirection: "row" },
  section: { paddingVertical: 6 },
  sectionLabel: {
    color: colors.textDim,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
    paddingHorizontal: 16,
    paddingVertical: 4,
    textTransform: "uppercase",
  },
  shortcut: { color: colors.textMuted, fontFamily: fonts.mono, fontSize: fontSizes.sm },
}));
