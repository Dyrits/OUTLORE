import { type ReactNode, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles, useTheme } from "../foundation/theme";
import { Button } from "../ui/button";
import { handCursor } from "../ui/pointer";
import {
  type CrestSearchEntry,
  crestGalleryNoticeOf,
  crestMatchesOf,
  crestsLedBy,
  shuffledCrestOf,
} from "./crestSearch";

const columns = 5;

/**
 * The gallery of the owner's Crests: a virtualized grid searchable by name, family or symbol, with Shuffle.
 * The entries and the drawing of one Crest are given, so the gallery holds no artwork of its own.
 */
export function CrestGallery({
  entries,
  isCompact = false,
  onSelect,
  renderCrest,
  selected,
}: {
  entries: ReadonlyArray<CrestSearchEntry>;
  /** Two rows of Crests with the search under them, for a dialog where the Crest is one choice among others. */
  isCompact?: boolean;
  onSelect: (number: number) => void;
  renderCrest: (entry: CrestSearchEntry) => ReactNode;
  selected: number;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  // The Crest a short grid starts with: the one held on opening or shuffled to, so a press never moves the cells.
  const [lead, setLead] = useState({ number: selected, turn: 0 });
  const matches = crestMatchesOf(entries, query);
  const notice = crestGalleryNoticeOf(entries, matches);
  const hasOtherCrest = matches.some((entry) => entry.number !== selected);
  const shuffle = () => {
    const next = shuffledCrestOf(matches, selected);
    if (next === null) return;
    setLead(({ turn }) => ({ number: next, turn: turn + 1 }));
    onSelect(next);
  };
  const toolbar = (
    <View style={fixed.toolbar}>
      <TextInput
        accessibilityLabel="Search the Crests"
        onChangeText={setQuery}
        placeholder="Search by name, family or symbol"
        placeholderTextColor={colors.placeholder}
        style={[styles.input, fixed.search]}
        value={query}
      />
      <Button isDisabled={!hasOtherCrest} isPrimary={false} label="Shuffle" onPress={shuffle} />
    </View>
  );
  return (
    <View style={fixed.gallery}>
      {!isCompact && toolbar}
      {notice !== null ? (
        <Text style={styles.muted}>{notice}</Text>
      ) : (
        <FlatList
          columnWrapperStyle={fixed.row}
          data={isCompact ? crestsLedBy(matches, lead.number) : matches}
          initialNumToRender={6}
          // Each shuffle draws a short grid again, from its top.
          key={isCompact ? lead.turn : "all"}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(entry) => String(entry.number)}
          nestedScrollEnabled
          numColumns={columns}
          renderItem={({ item }) => {
            const isSelected = item.number === selected;
            return (
              <Pressable
                accessibilityLabel={item.name}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                aria-pressed={isSelected}
                onPress={() => onSelect(item.number)}
                style={[local.cell, isSelected && local.selected]}
              >
                {renderCrest(item)}
              </Pressable>
            );
          }}
          style={isCompact ? fixed.compactGrid : fixed.grid}
        />
      )}
      {isCompact && toolbar}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { radii }) => ({
  cell: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: radii.md,
    borderWidth: 2,
    flex: 1,
    justifyContent: "center",
    padding: 4,
    ...handCursor,
  },
  selected: { borderColor: colors.accent },
}));

const fixed = StyleSheet.create({
  // Two rows of cells and the gap between them.
  compactGrid: { maxHeight: 110 },
  gallery: { gap: 10 },
  grid: { maxHeight: 320 },
  row: { gap: 6, marginBottom: 6 },
  search: { flex: 1 },
  toolbar: { alignItems: "center", flexDirection: "row", gap: 8 },
});
