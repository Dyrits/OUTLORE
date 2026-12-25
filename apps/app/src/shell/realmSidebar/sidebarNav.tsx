import { useMemo } from "react";
import { Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { SettingsIcon, type SettingsIconName } from "../../ui/settingsIcons";
import type { SidebarPage } from "../placeCatalog";
import { quickOpenShortcutLabelOf, shortcutPlatformOf } from "../quickOpen";
import { InboxRow } from "./inboxRow";
import { SidebarEntry } from "./sidebarEntry";

/** Props for the sidebar's named ways in, above its tree. */
export type SidebarNavProps = {
  readonly inboxCount: number;
  readonly onOpenArchive: () => void;
  readonly onOpenInbox: () => void;
  readonly onOpenLore: () => void;
  readonly onOpenQuickOpen: () => void;
  readonly onOpenReserves: () => void;
  /** The page on show, whose row is filled; null on a screen none of the rows names. */
  readonly openPage: SidebarPage | null;
};

const useNavStyles = makeThemedStyles((colors, { fonts }) => ({
  list: { gap: 1, paddingHorizontal: 8, paddingVertical: 8 },
  shortcut: { color: colors.textMuted, fontFamily: fonts.mono, fontSize: fontSizes.xs },
}));

/** The sidebar's rows by name: Search, the Inbox with what waits, Lore, Reserves and the Archive. */
export function SidebarNav({
  inboxCount,
  onOpenArchive,
  onOpenInbox,
  onOpenLore,
  onOpenQuickOpen,
  onOpenReserves,
  openPage,
}: SidebarNavProps) {
  const { colors } = useTheme();
  const local = useNavStyles();
  const platform = useMemo(shortcutPlatformOf, []);
  const markOf = (name: SettingsIconName) => <SettingsIcon name={name} size={15} tint={colors.textSecondary} />;
  return (
    <View style={local.list}>
      <SidebarEntry
        label="Search"
        mark={markOf("search")}
        onPress={onOpenQuickOpen}
        shape="line"
        title="Search"
        trailing={<Text style={local.shortcut}>{quickOpenShortcutLabelOf("quick-open", platform)}</Text>}
      />
      <InboxRow count={inboxCount} isSelected={openPage === "Inbox"} onPress={onOpenInbox} />
      <SidebarEntry
        isAnnouncedSelected={openPage === "Lore"}
        isSelected={openPage === "Lore"}
        label="Lore"
        mark={markOf("book")}
        onPress={onOpenLore}
        shape="line"
        title="Lore"
      />
      <SidebarEntry
        isAnnouncedSelected={openPage === "Reserves"}
        isSelected={openPage === "Reserves"}
        label="Reserves"
        mark={markOf("gauge")}
        onPress={onOpenReserves}
        shape="line"
        title="Reserves"
      />
      <SidebarEntry
        isAnnouncedSelected={openPage === "Archived"}
        isSelected={openPage === "Archived"}
        label="Archive and history"
        mark={markOf("archive")}
        onPress={onOpenArchive}
        shape="line"
        title="Archive"
      />
    </View>
  );
}
