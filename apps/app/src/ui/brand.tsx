import { Text, View } from "react-native";
import { fontSizes, makeThemedStyles } from "../foundation/theme";

/** The empty state of a place with nothing for the owner: one quiet line. */
export function EmptyBoard({ line }: { line: string }) {
  const local = useLocalStyles();
  return (
    <View style={local.empty}>
      <Text style={local.emptyText}>{line}</Text>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  empty: { alignItems: "center", paddingVertical: 28 },
  emptyText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.base },
}));
