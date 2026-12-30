import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { SettingsIcon } from "../ui/settingsIcons";
import { type SettingsSectionId, settingsSections } from "./settingsSections";

/**
 * One card of the Workshop: its title, an optional line under it or control beside it, and below them what the card
 * holds. With `onPress` the whole head is a link.
 */
export function SettingsCard({
  children,
  onPress,
  summary,
  title,
  trailing,
}: {
  children?: ReactNode;
  onPress?: () => void;
  /** A short line under the title. */
  summary?: string;
  title: string;
  /** A control at the card's right end, level with the title. */
  trailing?: ReactNode;
}) {
  const local = useLocalStyles();
  const head = (
    <View style={local.head}>
      <View style={local.headLeft}>
        <Text accessibilityRole="header" aria-level={2} style={local.title}>
          {title}
        </Text>
        {summary !== undefined && <Text style={local.summary}>{summary}</Text>}
      </View>
      {trailing !== undefined && <View style={local.trailing}>{trailing}</View>}
      {onPress !== undefined && <Text style={local.chevron}>›</Text>}
    </View>
  );
  return (
    <View style={local.card}>
      {onPress === undefined ? (
        head
      ) : (
        <Pressable accessibilityRole="button" onPress={onPress}>
          {head}
        </Pressable>
      )}
      {children !== undefined && <View style={local.body}>{children}</View>}
    </View>
  );
}

/** The menu column beside the Workshop's page: one entry per section, the one in view marked. */
export function SettingsMenu({
  active,
  onChoose,
}: {
  active: SettingsSectionId;
  onChoose: (id: SettingsSectionId) => void;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <ScrollView contentContainerStyle={local.menuEntries} style={local.menu}>
      <Text accessibilityRole="header" aria-level={2} style={local.menuTitle}>
        Workshop
      </Text>
      {/* Companions have a row of their own in the sidebar, which stands beside this menu (CHG-1090). */}
      {settingsSections.map((section) => {
        if (section.id === "companions") return null;
        const isActive = section.id === active;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            aria-current={isActive ? "page" : undefined}
            key={section.id}
            onPress={() => onChoose(section.id)}
            style={({ pressed }) => [local.entry, pressed && local.entryPressed, isActive && local.entryActive]}
          >
            <SettingsIcon name={section.icon} size={17} tint={isActive ? colors.text : colors.textMuted} />
            <Text style={[local.entryText, isActive && local.entryTextActive]}>{section.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  body: { gap: 12, paddingBottom: 16, paddingHorizontal: 16 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1 },
  chevron: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: 22 },
  entry: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 10,
    minHeight: 32,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  entryActive: { backgroundColor: colors.accentSoft },
  entryPressed: { backgroundColor: colors.controlHover },
  entryText: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "500" },
  entryTextActive: { color: colors.text, fontWeight: "700" },
  head: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headLeft: { flexGrow: 1, flexShrink: 1, gap: 2, minWidth: 180 },
  menu: { borderColor: colors.border, borderRightWidth: 1, flexGrow: 0, flexShrink: 0, width: 220 },
  menuEntries: { gap: 2, padding: 10 },
  menuTitle: {
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: fontSizes.lg,
    fontWeight: "700",
    paddingBottom: 10,
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  summary: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
  trailing: { alignItems: "center", flexDirection: "row", flexShrink: 1, flexWrap: "wrap", gap: 16 },
}));
