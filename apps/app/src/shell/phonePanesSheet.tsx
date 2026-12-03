import { useEffect, useRef } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { fontSizes, fonts, makeThemedStyles, radii } from "../foundation/theme";
import { StateBadge } from "../ui/stateMarks";
import { barBottom } from "./phoneBar";
import type { PhonePaneRow } from "./phonePanesRules";
import { barHeight, withOpacity } from "./phoneShell";

/** The gap between the sheet and the bar beneath it. */
const sheetGap = 10;

/**
 * The sheet listing a quest's panes (realm-workspaces): a split never draws on a phone, so a quest whose Arrangement
 * holds several panes opens this sheet, and choosing a pane shows that one pane.
 * It is a modal dialog, which on web holds the focus while open, closes on Escape, and then gives the focus back.
 */
export function PhonePanesSheet({
  onClose,
  onChoose,
  questTitle,
  rows,
}: {
  onClose: () => void;
  onChoose: (paneId: string) => void;
  questTitle: string;
  rows: ReadonlyArray<PhonePaneRow>;
}) {
  const local = useLocalStyles();
  const { height } = useWindowDimensions();
  const appear = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(appear, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: false,
    }).start();
  }, [appear]);
  const name = `${questTitle} panes`;
  return (
    <Modal
      animationType="none"
      aria-label={name}
      navigationBarTranslucent
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible
    >
      <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={local.scrim} />
      <Animated.View
        accessibilityLabel={name}
        accessibilityViewIsModal
        style={[
          local.sheet,
          {
            maxHeight: height * 0.5,
            opacity: appear,
            transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
          },
        ]}
      >
        <View style={local.grab} />
        <Text accessibilityRole="header" style={local.title}>{`${questTitle} · ${rows.length} panes`}</Text>
        <ScrollView>
          {rows.map((row) => (
            <Pressable
              accessibilityRole="button"
              key={row.key}
              onPress={() => onChoose(row.paneId)}
              style={({ pressed }) => [local.row, pressed && local.rowPressed]}
            >
              <View style={local.text}>
                <Text numberOfLines={1} style={local.name}>
                  {row.title}
                </Text>
                <Text numberOfLines={1} style={local.note}>
                  {row.note}
                </Text>
              </View>
              {row.state !== null && <StateBadge state={row.state} />}
            </Pressable>
          ))}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  grab: {
    alignSelf: "center",
    backgroundColor: colors.borderStrong,
    borderRadius: 3,
    height: 5,
    marginBottom: 10,
    width: 38,
  },
  name: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  note: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  row: { alignItems: "center", borderRadius: radii.xl, flexDirection: "row", gap: 10, marginBottom: 6, padding: 12 },
  rowPressed: { backgroundColor: colors.controlHover },
  scrim: { backgroundColor: withOpacity("#0f121a", 0.2), bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
  sheet: {
    backgroundColor: colors.page,
    borderColor: colors.edge,
    borderRadius: 24,
    borderWidth: 1,
    bottom: barBottom + barHeight + sheetGap,
    elevation: 10,
    left: 12,
    padding: 12,
    position: "absolute",
    right: 12,
    shadowColor: colors.shadow,
    shadowOffset: { height: 10, width: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
  },
  text: { flex: 1 },
  title: {
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: fontSizes.base,
    fontWeight: "600",
    marginBottom: 8,
    paddingHorizontal: 4,
  },
}));
