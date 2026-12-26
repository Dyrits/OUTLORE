import type { ConnectorCard } from "@outlore/contracts";
import { Pressable, Text, TextInput, View } from "react-native";
import { connectorTileOf, isConnectorSought } from "../connectors";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";

/** The catalog as tiles under a search box; pressing one opens that connector's page. */
export function ConnectorTiles({
  cards,
  onOpen,
  onType,
  typed,
}: {
  cards: ReadonlyArray<ConnectorCard>;
  onOpen: (id: string) => void;
  onType: (typed: string) => void;
  /** What is in the search box, kept by the section so that it survives a visit to a page. */
  typed: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const local = useLocalStyles();
  const found = cards.filter((card) => isConnectorSought(card, typed));
  return (
    <>
      <TextInput
        accessibilityLabel="Find a connector"
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={onType}
        placeholder="Find a connector"
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        value={typed}
      />
      {cards.length > 0 && found.length === 0 && <Text style={styles.muted}>No connector matches.</Text>}
      <View style={local.grid}>
        {found.map((card) => {
          const tile = connectorTileOf(card);
          return (
            <Pressable
              accessibilityLabel={`${card.name}, ${tile.label}`}
              accessibilityRole="button"
              key={card.id}
              onPress={() => onOpen(card.id)}
              style={({ pressed }) => [local.tile, pressed && local.tilePressed]}
            >
              <View style={local.mark}>
                <Text style={local.markText}>{card.name.slice(0, 1)}</Text>
              </View>
              <View style={local.words}>
                <Text numberOfLines={2} style={local.name}>
                  {card.name}
                </Text>
                <Text numberOfLines={2} style={local.description}>
                  {card.description}
                </Text>
              </View>
              <Text style={[local.state, tile.isDone && local.done, tile.isStep && local.step]}>
                {tile.isDone ? `✓ ${tile.label}` : tile.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  description: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  done: { backgroundColor: colors.successSoft, borderColor: colors.successSoft, color: colors.successText },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  mark: {
    alignItems: "center",
    backgroundColor: colors.controlActive,
    borderRadius: radii.md,
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  markText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
  name: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
  state: {
    borderColor: "transparent",
    borderRadius: radii.pill,
    borderWidth: 1,
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    fontWeight: "600",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  step: { borderColor: colors.edge, borderRadius: radii.md, color: colors.text },
  tile: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    // Two tiles to a row where there is room for them, one where there is not.
    flexBasis: 300,
    flexDirection: "row",
    flexGrow: 1,
    flexShrink: 1,
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  tilePressed: { backgroundColor: colors.controlHover },
  words: { flex: 1, gap: 2, minWidth: 0 },
}));
