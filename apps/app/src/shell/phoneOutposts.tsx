import type { WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { Text } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { NewOutpostModal } from "../outposts/newOutpostModal";
import { useRealmListing } from "../realms";
import { ActionMenu } from "../ui/actionMenu";
import { StateMark } from "../ui/stateMarks";
import { GroupedRow, RowGroup } from "./groupedList";
import { PhoneIcon } from "./phoneIcons";
import { PhoneChevron, PhoneHeading, PhoneHeadingButton, PhoneScreen } from "./phoneList";
import { outpostLabelOf, outpostRowsOf } from "./phoneListRules";
import { PhoneRealmRow } from "./phoneRealmRow";
import type { OutpostListing } from "./questTree";
import { outpostPinLabelOf, pinOutpostRequestOf } from "./realmSidebar";

const menuTarget = { height: 44, width: 44 };

/** The Outposts tab: the Realm on show, its Outposts and the Borderlands, each opening its channel. */
export function PhoneOutposts({
  client,
  onOpenChannel,
}: {
  client: ServiceClient;
  /** Opens an Outpost's channel, or the Borderlands' with null. */
  onOpenChannel: (listing: OutpostListing | null) => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { data, error } = useRealmListing(client, listedMissions);
  const [isNamingOutpost, setNamingOutpost] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const pin = (outpostId: WorkspaceId, isPinned: boolean) => {
    setFailure(null);
    client.request(pinOutpostRequestOf(outpostId, isPinned)).catch((reason) => setFailure(messageOf(reason)));
  };
  const rows = data === null ? [] : outpostRowsOf(data.workspaces, data.missions);
  return (
    <PhoneScreen>
      <PhoneHeading
        actions={<PhoneHeadingButton icon="plus" label="New Outpost" onPress={() => setNamingOutpost(true)} />}
        title="Outposts"
      />
      <PhoneRealmRow />
      {(error ?? failure) !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {failure ?? error}
        </Text>
      )}
      {data === null && error === null && <Text style={styles.muted}>Loading Outposts…</Text>}
      {rows.length > 0 && (
        <RowGroup>
          {rows.map((row) => (
            <GroupedRow
              accessibilityLabel={outpostLabelOf(row)}
              aside={
                row.id === null ? null : (
                  <ActionMenu
                    accessibilityLabel={`${row.name} actions`}
                    actions={[
                      {
                        label: outpostPinLabelOf(row.name, row.isPinned),
                        onPress: () => row.id !== null && pin(row.id, !row.isPinned),
                      },
                    ]}
                    buttonStyle={menuTarget}
                    width={220}
                  />
                )
              }
              key={row.id ?? "borderlands"}
              lead={<PhoneIcon color={colors.textSecondary} name={row.id === null ? "map" : "folder"} size={20} />}
              note={row.note}
              onPress={() => onOpenChannel(row.id === null ? null : { id: row.id, name: row.name })}
              title={row.name}
              trailing={
                <>
                  {row.marks.map((state) => (
                    <StateMark key={state} size={12} state={state} />
                  ))}
                  {row.id === null && <PhoneChevron />}
                </>
              }
            />
          ))}
        </RowGroup>
      )}
      {isNamingOutpost && (
        <NewOutpostModal
          client={client}
          initial={{ name: "", path: "" }}
          isFolderRequired={false}
          onCancel={() => setNamingOutpost(false)}
        />
      )}
    </PhoneScreen>
  );
}
