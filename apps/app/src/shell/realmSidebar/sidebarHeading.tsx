import { Text } from "react-native";
import { fontSizes, makeThemedStyles } from "../../foundation/theme";

// The title of a section of the sidebar (audit P5): the wide sidebar's activity lists and the phone's side menu.

const useHeadingStyles = makeThemedStyles((colors, { fonts }) => ({
  heading: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
    letterSpacing: 0.4,
    paddingHorizontal: 8,
    textTransform: "uppercase",
  },
  // The phone's side menu has no gap of its own between sections, so its titles keep that room and are set wider.
  spaced: { letterSpacing: 0.8, marginBottom: 4, marginTop: 18 },
}));

export function SidebarHeading({ isSpaced = false, title }: { readonly isSpaced?: boolean; readonly title: string }) {
  const local = useHeadingStyles();
  return <Text style={[local.heading, isSpaced && local.spaced]}>{title}</Text>;
}
