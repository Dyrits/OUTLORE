import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";

/** The part of the window a sheet may take, so what it covers stays in sight above it. */
const tallest = 0.75;

/**
 * A panel that rises from the foot of a narrow window over a scrim, with a title and a close button; pressing the scrim,
 * the close button, the phone's Back or Escape closes it. It opens in its own layer over the window, so the focus stays
 * in it on the web.
 */
export function BottomSheet({ children, onClose, title }: { children: ReactNode; onClose: () => void; title: string }) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const { height } = useWindowDimensions();
  return (
    <Modal accessibilityLabel={title} animationType="slide" onRequestClose={onClose} transparent visible>
      <View style={local.layer}>
        <Pressable
          accessibilityLabel="Close the sheet"
          accessibilityRole="button"
          onPress={onClose}
          style={local.scrim}
        />
        <View accessibilityLabel={title} style={[local.sheet, { maxHeight: height * tallest }]}>
          <View style={local.grab} />
          <View style={local.header}>
            <Text accessibilityRole="header" style={local.title}>
              {title}
            </Text>
            <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={local.close}>
              <Svg
                fill="none"
                height={18}
                stroke={colors.textSecondary}
                strokeLinecap="round"
                strokeWidth={2}
                viewBox="0 0 24 24"
                width={18}
              >
                <Path d="M6 6l12 12M18 6L6 18" />
              </Svg>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={local.content}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  close: { alignItems: "center", borderRadius: radii.pill, height: 44, justifyContent: "center", width: 44 },
  content: { gap: 12, paddingBottom: 24, paddingHorizontal: 14 },
  grab: {
    alignSelf: "center",
    backgroundColor: colors.borderStrong,
    borderRadius: 3,
    height: 5,
    marginTop: 8,
    width: 36,
  },
  header: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", paddingLeft: 14 },
  layer: { flex: 1, justifyContent: "flex-end" },
  scrim: { backgroundColor: "#0f121a55", bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.xl, fontWeight: "700" },
}));
