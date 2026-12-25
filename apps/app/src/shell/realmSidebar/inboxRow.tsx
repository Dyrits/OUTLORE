import { useTheme } from "../../foundation/theme";
import { SettingsIcon } from "../../ui/settingsIcons";
import { CountBadge, SidebarEntry } from "./sidebarEntry";

/** Props for the wide sidebar's Inbox row (task 26). */
export type InboxRowProps = {
  readonly count: number;
  readonly isSelected?: boolean | undefined;
  readonly onPress: () => void;
};

/** The wide sidebar's Inbox entry, showing how many items currently wait on the owner. */
export function InboxRow({ count, isSelected = false, onPress }: InboxRowProps) {
  const { colors } = useTheme();
  return (
    <SidebarEntry
      isAnnouncedSelected={isSelected}
      isSelected={isSelected}
      label={count > 0 ? `Inbox, ${count} waiting` : "Inbox"}
      mark={<SettingsIcon name="inbox" size={15} tint={colors.textSecondary} />}
      onPress={onPress}
      shape="line"
      title="Inbox"
      trailing={<CountBadge count={count} tone={count === 0 ? "empty" : "waiting"} />}
    />
  );
}
