import type { ReactNode } from "react";
import { View } from "react-native";
import { makeThemedStyles } from "../foundation/theme";

/** One card holding rows. Each row draws a top border of one point in the card's border colour; the first one's is hidden. */
export function CardRows({ children }: { children: ReactNode }) {
  const local = useLocalStyles();
  return (
    <View style={local.card}>
      <View style={local.rows}>{children}</View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { radii }) => ({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  rows: { marginTop: -1 },
}));
