import type { WorkspaceId } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { fontSizes, fonts, makeThemedStyles, radii } from "../foundation/theme";
import { outpostPinLabelOf } from "./realmSidebar/outpostPinRules";

/** The Outpost an Outpost row of the side menu shows. */
export type PhoneOutpost = { readonly id: WorkspaceId; readonly name: string; readonly pinnedAt: number | null };

/** Props for one Outpost row of the phone's side menu. */
export type PhoneOutpostRowProps = {
  /** What the row says beneath the name, such as the quest count. */
  readonly note: string;
  readonly onOpen: () => void;
  readonly onTogglePin: () => void;
  readonly outpost: PhoneOutpost;
};

/** One Outpost of the phone's side menu: a row that opens its channel, and a 44 pt button that pins or unpins it. */
export function PhoneOutpostRow({ note, onOpen, onTogglePin, outpost }: PhoneOutpostRowProps) {
  const local = useLocalStyles();
  const isPinned = outpost.pinnedAt !== null;
  return (
    <View style={local.line}>
      <Pressable
        accessibilityLabel={`${outpost.name}. ${note}`}
        accessibilityRole="button"
        onPress={onOpen}
        style={({ pressed }) => [local.main, pressed && local.pressed]}
      >
        <Text style={local.name}>{isPinned ? `${outpost.name} · Pinned` : outpost.name}</Text>
        <Text style={local.note}>{note}</Text>
      </Pressable>
      <Pressable
        accessibilityLabel={outpostPinLabelOf(outpost.name, isPinned)}
        accessibilityRole="button"
        onPress={onTogglePin}
        style={({ pressed }) => [local.pin, pressed && local.pressed]}
      >
        <Text style={local.note}>{isPinned ? "Unpin" : "Pin"}</Text>
      </Pressable>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  line: { alignItems: "center", flexDirection: "row" },
  main: {
    alignItems: "center",
    borderRadius: radii.xl,
    flex: 1,
    flexDirection: "row",
    gap: 10,
    justifyContent: "space-between",
    minHeight: 44,
    paddingHorizontal: 10,
  },
  name: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  note: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  pin: {
    alignItems: "center",
    borderRadius: radii.xl,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 8,
  },
  pressed: { backgroundColor: colors.controlHover },
}));
