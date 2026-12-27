import { Text, View } from "react-native";
import { fontSizes, makeThemedStyles } from "../foundation/theme";

/** A page's heading: its name, unless the frame already says it, and what the page is for. */
export function PageHeading({ line, title }: { line: string; title: string | null }) {
  const local = useLocalStyles();
  return (
    <View style={local.heading}>
      {title !== null && (
        <Text accessibilityRole="header" style={local.title}>
          {title}
        </Text>
      )}
      <Text style={local.line}>{line}</Text>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  heading: { gap: 2 },
  line: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.base },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.title, fontWeight: "700" },
}));
