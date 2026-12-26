import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { UpdateNotice } from "../updates";
import { PhoneIcon, type PhoneIconName } from "./phoneIcons";
import { hasOwnTitleBar } from "./topBar";
import { dragRegion } from "./windowRegions";

// What the phone's tab screens are drawn with: a large heading and the screen beneath it.

/** The large heading of a tab's first screen, with what it says beneath and its buttons at the right. */
export function PhoneHeading({
  actions = null,
  note = null,
  title,
}: {
  actions?: ReactNode;
  note?: ReactNode;
  title: string;
}) {
  const local = useLocalStyles();
  return (
    <View style={local.heading}>
      <View style={local.headingText}>
        <Text accessibilityRole="header" style={local.title}>
          {title}
        </Text>
        {note !== null && <Text style={local.note}>{note}</Text>}
      </View>
      <UpdateNotice />
      {actions}
    </View>
  );
}

/** A 44 pt icon button of a tab's heading. */
export function PhoneHeadingButton({
  icon,
  label,
  onPress,
}: {
  icon: PhoneIconName;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [local.button, pressed && local.pressed]}
    >
      <PhoneIcon color={colors.text} name={icon} />
    </Pressable>
  );
}

/** A tab's screen: it scrolls, its heading with it, under the strip that drags a window with no title bar of its own. */
export function PhoneScreen({ children }: { children: ReactNode }) {
  const local = useLocalStyles();
  return (
    <View style={local.page}>
      {hasOwnTitleBar && <View style={[local.titleBar, dragRegion]} />}
      <ScrollView contentContainerStyle={local.content} keyboardShouldPersistTaps="handled" style={local.scroll}>
        {children}
      </ScrollView>
    </View>
  );
}

/** The mark at a row's right that says it leads somewhere. */
export function PhoneChevron() {
  const { colors } = useTheme();
  return <PhoneIcon color={colors.textMuted} name="chevron" size={16} />;
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  button: { alignItems: "center", borderRadius: radii.pill, height: 44, justifyContent: "center", width: 44 },
  content: { gap: 14, paddingBottom: 24, paddingHorizontal: 16 },
  heading: { alignItems: "flex-end", flexDirection: "row", gap: 4, paddingTop: 16 },
  headingText: { flex: 1, gap: 2, minWidth: 0, paddingBottom: 4 },
  note: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
  page: { backgroundColor: colors.page, flex: 1 },
  pressed: { backgroundColor: colors.controlHover },
  scroll: { flex: 1 },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: 28, fontWeight: "700", lineHeight: 34 },
  titleBar: { height: 36 },
}));
