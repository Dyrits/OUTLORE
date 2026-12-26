import type { Realm } from "@outlore/contracts";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { CrestArtView } from "../crest";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { handCursor } from "../ui/pointer";

/** One Realm of the Workshop's list: its Crest and name, chosen by a press, with its drag grip and move buttons. */
export function RealmRow({
  grip,
  isActive,
  isChosen,
  isFirst,
  isLast,
  onChoose,
  onMove,
  realm,
}: {
  /** The handle the row is dragged by, or null where dragging is not offered. */
  grip: ReactNode;
  isActive: boolean;
  isChosen: boolean;
  isFirst: boolean;
  isLast: boolean;
  onChoose: () => void;
  onMove: (step: -1 | 1) => void;
  realm: Realm;
}) {
  const local = useLocalStyles();
  const moveButtonOf = (step: -1 | 1, isAtEnd: boolean) => (
    <Pressable
      accessibilityLabel={`Move ${realm.name} ${step === -1 ? "up" : "down"}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: isAtEnd }}
      disabled={isAtEnd}
      onPress={() => onMove(step)}
      style={[local.move, handCursor]}
    >
      <Text style={[local.moveText, isAtEnd && local.moveOff]}>{step === -1 ? "↑" : "↓"}</Text>
    </Pressable>
  );
  return (
    <View style={local.row}>
      {grip}
      <Pressable
        accessibilityLabel={`${realm.name}${isActive ? ", the Realm you are in" : ""}`}
        accessibilityRole="button"
        accessibilityState={{ selected: isChosen }}
        aria-current={isChosen}
        onPress={onChoose}
        style={({ pressed }) => [local.choose, (pressed || isChosen) && local.chosen, handCursor]}
      >
        <CrestArtView name={realm.name} number={realm.crest.number} size={22} />
        <View style={local.names}>
          <Text style={local.name}>{realm.name}</Text>
          <Text style={local.detail}>{isActive ? "The Realm you are in" : "Choose to manage it below"}</Text>
        </View>
      </Pressable>
      {moveButtonOf(-1, isFirst)}
      {moveButtonOf(1, isLast)}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  choose: {
    alignItems: "center",
    borderRadius: radii.sm,
    flex: 1,
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  chosen: { backgroundColor: colors.controlActive },
  detail: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  move: { borderRadius: radii.sm, paddingHorizontal: 10, paddingVertical: 8 },
  moveOff: { color: colors.textDim },
  moveText: { color: colors.text, fontSize: fontSizes.lg },
  name: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "600" },
  names: { flexShrink: 1, gap: 2 },
  row: { alignItems: "center", flexDirection: "row", gap: 8 },
}));
