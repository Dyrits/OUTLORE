import { Platform, Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms";
import { PhoneIcon, type PhoneIconName } from "./phoneIcons";
import { type PhoneTab, phoneTabs } from "./phoneShell";
import type { Place } from "./placeCatalog";

const icons: Record<PhoneTab, PhoneIconName> = { inbox: "inbox", more: "menu", outposts: "map", quests: "quests" };

/** What the Inbox tab says aloud: its name, and how many items wait when some do. */
export const inboxTabLabelOf = (count: number) => (count > 0 ? `Inbox, ${count} waiting` : "Inbox");

/**
 * The phone's four tabs, at the foot of the window and always the same: Inbox with how many items wait, Outposts,
 * Quests and More. Pressing a tab opens its first screen, also from deeper in the same tab.
 */
export function PhoneTabBar({
  client,
  onSelect,
  tab,
}: {
  client: ServiceClient;
  onSelect: (place: Place) => void;
  /** The lit tab. */
  tab: PhoneTab | null;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const { activeRealmId } = useRealms();
  const { data } = useServiceQuery(client, { _tag: "ReadInbox", realmId: activeRealmId });
  const waiting = data?.rows.length ?? 0;
  return (
    <View role="navigation">
      <View accessibilityLabel="Tabs" accessibilityRole="tablist" style={local.bar}>
        {phoneTabs.map(({ id, label, place }) => {
          const isLit = tab === id;
          const count = id === "inbox" ? waiting : 0;
          const color = isLit ? colors.accentText : colors.textMuted;
          return (
            <Pressable
              accessibilityLabel={id === "inbox" ? inboxTabLabelOf(waiting) : label}
              accessibilityRole="tab"
              accessibilityState={{ selected: isLit }}
              aria-selected={isLit}
              key={id}
              onPress={() => onSelect(place)}
              style={({ pressed }) => [local.tab, pressed && local.pressed]}
            >
              <PhoneIcon color={color} name={icons[id]} size={21} />
              <Text numberOfLines={1} style={[local.label, { color }, isLit && local.labelLit]}>
                {label}
              </Text>
              {count > 0 && (
                <View style={local.badge}>
                  <Text style={local.badgeText}>{count}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  badge: {
    alignItems: "center",
    backgroundColor: colors.warningSoft,
    borderRadius: radii.pill,
    left: "50%",
    marginLeft: 6,
    minWidth: 16,
    paddingHorizontal: 4,
    position: "absolute",
    top: 3,
  },
  badgeText: {
    color: colors.warningText,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "700",
    lineHeight: 16,
  },
  // A phone keeps the tabs clear of its home bar or gesture area.
  bar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: "row",
    paddingBottom: Platform.OS === "web" ? 6 : 24,
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  label: { fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "500" },
  labelLit: { fontWeight: "700" },
  pressed: { backgroundColor: colors.controlHover },
  tab: { alignItems: "center", borderRadius: radii.xl, flex: 1, gap: 3, justifyContent: "center", minHeight: 52 },
}));
