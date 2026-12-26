import { ScrollView } from "react-native";
import { useHarnesses } from "../editors/runners";
import type { ServiceClient } from "../foundation/client";
import { makeThemedStyles, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms";
import { type SettingsSectionId, settingsGroups, settingsSectionOf } from "../settings/settingsSections";
import { SettingsIcon } from "../ui/settingsIcons";
import { GroupedRow, RowGroup } from "./groupedList";
import { PhoneChevron } from "./phoneList";
import { currentOf, workshopNoteOf } from "./workshopNotes";

/** A narrow window's Workshop: its sections in grouped rows, each with how it stands; a press opens one. */
export function PhoneWorkshop({
  client,
  onChoose,
}: {
  client: ServiceClient;
  onChoose: (section: SettingsSectionId) => void;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const { activeRealm } = useRealms();
  const harnesses = useHarnesses(client);
  const connectors = useServiceQuery(client, { _tag: "ListConnectors" });
  const remote = useServiceQuery(client, { _tag: "ReadRemoteAccess" });
  const settings = useServiceQuery(client, { _tag: "ReadSettings" });
  const facts = {
    connectors: currentOf(connectors),
    harnesses: currentOf(harnesses),
    permissionMode: currentOf(settings)?.defaultPermissionMode,
    realmName: activeRealm.name,
    remote: currentOf(remote),
  };
  return (
    <ScrollView contentContainerStyle={local.content} style={local.page}>
      {settingsGroups.map((group) => (
        <RowGroup key={group.label} label={group.label}>
          {group.sections.map((id) => {
            const { icon, label } = settingsSectionOf(id);
            const note = workshopNoteOf(id, facts);
            return (
              <GroupedRow
                accessibilityLabel={`${label}. ${note}`}
                key={id}
                lead={<SettingsIcon name={icon} size={20} tint={colors.textSecondary} />}
                note={note}
                onPress={() => onChoose(id)}
                title={label}
                trailing={<PhoneChevron />}
              />
            );
          })}
        </RowGroup>
      ))}
    </ScrollView>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  content: { gap: 14, paddingBottom: 24, paddingHorizontal: 16, paddingTop: 8 },
  page: { backgroundColor: colors.page, flex: 1 },
}));
