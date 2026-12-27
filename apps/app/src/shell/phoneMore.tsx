import { useHostMenu } from "../foundation/hostContext";
import { useTheme } from "../foundation/theme";
import { useRealms } from "../realms";
import { GroupedRow, RowGroup } from "./groupedList";
import { PhoneIcon, type PhoneIconName } from "./phoneIcons";
import { PhoneChevron, PhoneHeading, PhoneScreen } from "./phoneList";
import type { Place } from "./placeCatalog";

const pages: ReadonlyArray<{ icon: PhoneIconName; note: string; place: Place; title: string }> = [
  { icon: "book", note: "What quests remember", place: "Lore", title: "Lore" },
  { icon: "gauge", note: "Usage, budgets and plan limits", place: "Reserves", title: "Reserves" },
  { icon: "archive", note: "Finished and put-away work", place: "Archived", title: "Archive" },
];

/** The More tab: the pages with no tab of their own, the computer this device is on, and the Workshop. */
export function PhoneMore({
  onOpen,
  onOpenComputer,
}: {
  onOpen: (place: Place) => void;
  /** Opens the Workshop's Remote access, where the paired computers are. */
  onOpenComputer: () => void;
}) {
  const { colors } = useTheme();
  const { activeRealm, isUnreachable } = useRealms();
  const hostMenu = useHostMenu();
  const row = ({
    icon,
    note,
    onPress,
    title,
  }: {
    icon: PhoneIconName;
    note?: string;
    onPress: () => void;
    title: string;
  }) => (
    <GroupedRow
      accessibilityLabel={note === undefined ? title : `${title}. ${note}`}
      key={title}
      lead={<PhoneIcon color={colors.textSecondary} name={icon} size={20} />}
      note={note}
      onPress={onPress}
      title={title}
      trailing={<PhoneChevron />}
    />
  );
  return (
    <PhoneScreen>
      <PhoneHeading title="More" />
      <RowGroup>{pages.map((page) => row({ ...page, onPress: () => onOpen(page.place) }))}</RowGroup>
      <RowGroup label="This device">
        {row({
          icon: "monitor",
          note: isUnreachable ? "Unreachable" : "Connected",
          onPress: onOpenComputer,
          title: activeRealm.hostName,
        })}
        {hostMenu !== null && row({ icon: "plus", onPress: hostMenu.onAdd, title: "Pair another computer" })}
      </RowGroup>
      <RowGroup>
        {row({
          icon: "gear",
          note: "Look, providers, connectors and more",
          onPress: () => onOpen("Settings"),
          title: "Workshop",
        })}
      </RowGroup>
    </PhoneScreen>
  );
}
