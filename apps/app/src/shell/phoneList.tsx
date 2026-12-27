import { Children, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { UpdateNotice } from "../updates";
import { PhoneIcon, type PhoneIconName } from "./phoneIcons";
import { hasOwnTitleBar } from "./topBar";
import { dragRegion } from "./windowRegions";

// What the phone's tab screens are drawn with: a large heading, grouped cards, and rows of one height.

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

/** Rows that belong together, in one card with hairlines between them, under a label when one is given. */
export function PhoneGroup({ children, label }: { children: ReactNode; label?: string | undefined }) {
  const local = useLocalStyles();
  return (
    <View style={local.group}>
      {label !== undefined && (
        <Text accessibilityRole="header" style={local.label}>
          {label}
        </Text>
      )}
      <View style={local.card}>
        {Children.toArray(children).map((child, index) => (
          <View key={(child as { key?: string }).key ?? index} style={index > 0 && local.divider}>
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * One row of a group: a mark, a title over its note, and what stands at the right. The row is one button; `aside` is a
 * button of its own beside it, so no button sits inside another.
 */
export function PhoneRow({
  accessibilityLabel,
  aside,
  lead,
  note,
  onPress,
  title,
  trailing,
}: {
  accessibilityLabel: string;
  aside?: ReactNode;
  lead?: ReactNode;
  note?: string | undefined;
  onPress: () => void;
  title: string;
  trailing?: ReactNode;
}) {
  const local = useLocalStyles();
  return (
    <View style={local.line}>
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [local.row, pressed && local.pressed]}
      >
        {lead !== undefined && <View style={local.lead}>{lead}</View>}
        <View style={local.rowText}>
          <Text numberOfLines={1} style={local.rowTitle}>
            {title}
          </Text>
          {note !== undefined && (
            <Text numberOfLines={1} style={local.note}>
              {note}
            </Text>
          )}
        </View>
        {trailing !== undefined && <View style={local.trailing}>{trailing}</View>}
      </Pressable>
      {aside}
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
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    overflow: "hidden",
  },
  content: { gap: 14, paddingBottom: 24, paddingHorizontal: 16 },
  divider: { borderTopColor: colors.border, borderTopWidth: 1 },
  group: { gap: 6 },
  heading: { alignItems: "flex-end", flexDirection: "row", gap: 4, paddingTop: 16 },
  headingText: { flex: 1, gap: 2, minWidth: 0, paddingBottom: 4 },
  label: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
  lead: { alignItems: "center", justifyContent: "center", width: 24 },
  line: { alignItems: "center", flexDirection: "row" },
  note: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
  page: { backgroundColor: colors.page, flex: 1 },
  pressed: { backgroundColor: colors.controlHover },
  row: { alignItems: "center", flex: 1, flexDirection: "row", gap: 12, minHeight: 60, padding: 10, paddingLeft: 14 },
  rowText: { flex: 1, gap: 2, minWidth: 0 },
  rowTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  scroll: { flex: 1 },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: 28, fontWeight: "700", lineHeight: 34 },
  titleBar: { height: 36 },
  trailing: { alignItems: "center", flexDirection: "row", gap: 8, paddingRight: 4 },
}));
