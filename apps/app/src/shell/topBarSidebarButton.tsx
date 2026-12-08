import type { RealmCrest } from "@outlore/contracts";
import { Pressable, Text, View, type ViewStyle } from "react-native";
import { CrestArtView } from "../crest";
import type { SidebarSide } from "../foundation/sidebarPreferenceRules";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { noDragRegion } from "./windowRegions";

/** Sidebar toggle descriptor shown in the wide window's top bar. */
export type TopBarSidebar = {
  /** Shown on the tucked toggle below 1400 px beside the sidebar icon (task 26). */
  readonly crest?: RealmCrest | undefined;
  /** Whether the Realm of that Crest needs the owner, marked by a dot on it (realm-workspaces, Batch 5). */
  readonly hasAttention?: boolean | undefined;
  /** Shown beside the Crest on the tucked toggle when items wait in the Inbox. */
  readonly inboxCount?: number | undefined;
  readonly isPinned: boolean;
  readonly label?: string | undefined;
  readonly onToggle: () => void;
  /** The current Realm's name, drawn as its initial when the app holds no art for its Crest. */
  readonly realmName?: string | undefined;
  readonly side: SidebarSide;
};

type Props = {
  readonly activeStyle: ViewStyle;
  readonly baseStyle: ViewStyle;
  readonly icon: React.ReactNode;
  readonly sidebar: TopBarSidebar;
};

const useButtonStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  attentionMark: {
    backgroundColor: colors.warning,
    borderColor: colors.page,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    height: 7,
    position: "absolute",
    right: -2,
    top: -2,
    width: 7,
  },
  badge: {
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
  },
  tucked: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 8,
    width: "auto",
  },
}));

/** Top-bar button that pins, opens, or hides the sidebar, carrying the Realm Crest and Inbox count when tucked. */
export function TopBarSidebarButton({ activeStyle, baseStyle, icon, sidebar }: Props) {
  const styles = useButtonStyles();
  return (
    <Pressable
      accessibilityLabel={sidebar.label ?? (sidebar.isPinned ? "Unpin the sidebar (⌘B)" : "Pin the sidebar (⌘B)")}
      accessibilityRole="button"
      accessibilityState={{ selected: sidebar.isPinned }}
      onPress={sidebar.onToggle}
      style={({ pressed }) => [
        baseStyle,
        sidebar.crest !== undefined && styles.tucked,
        (pressed || sidebar.isPinned) && activeStyle,
        noDragRegion,
      ]}
    >
      {icon}
      {sidebar.crest !== undefined && (
        <View>
          <CrestArtView isActive name={sidebar.realmName ?? ""} number={sidebar.crest.number} size={16} />
          {sidebar.hasAttention === true && <View style={styles.attentionMark} testID="crest-needs-owner" />}
        </View>
      )}
      {(sidebar.inboxCount ?? 0) > 0 && <Text style={styles.badge}>{sidebar.inboxCount}</Text>}
    </Pressable>
  );
}
