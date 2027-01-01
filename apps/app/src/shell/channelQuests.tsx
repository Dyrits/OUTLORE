import type { MissionId, MissionSummary, WorkspaceId } from "@outlore/contracts";
import { useContext, useState } from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { mobileIconTarget } from "../conversation/mobileHeader";
import { OpenPanes } from "../conversation/replyLine";
import type { ServiceClient } from "../foundation/client";
import { shortAgoOf } from "../foundation/formatting";
import { inOutpostOf } from "../foundation/outpostFilter";
import { listedMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { stateLabels, useTheme } from "../foundation/theme";
import { useEnding } from "../foundation/useEnding";
import { EndingConfirmation } from "../quests/missionActions";
import { useChannelListing } from "../realms";
import { ActionMenu } from "../ui/actionMenu";
import { Button } from "../ui/button";
import { StateMark } from "../ui/stateMarks";
import { questMenuActionsOf, questNoteOf } from "./channelListRules";
import { useChannelListStyles } from "./channelListStyles";
import { GroupedRow, RowSections } from "./groupedList";
import { PhoneIcon } from "./phoneIcons";
import { questGroupsOf } from "./phoneListRules";
import { QuestMenuArea } from "./questContextMenu";
import { SearchField } from "./searchField";
import { useStartQuest } from "./useStartQuest";

/**
 * The Quests tab lists the quests of the channel's Outpost, or of the Borderlands, grouped by how they stand and
 * searched by title. Pressing a row opens its conversation in the next pane.
 */
export function ChannelQuests({
  client,
  hasNewButton = true,
  isTouch = false,
  onOpen,
  openMission,
  outpostId,
}: {
  client: ServiceClient;
  /** False where New quest already stands beside the list, as after the panel's tabs. */
  hasNewButton?: boolean;
  isTouch?: boolean;
  onOpen: (missionId: MissionId) => void;
  openMission?: MissionId | undefined;
  outpostId: WorkspaceId | null;
}) {
  const styles = useStyles();
  const local = useChannelListStyles();
  const { data, error } = useChannelListing(client, listedMissions, outpostId);
  const { failure, isStarting, start } = useStartQuest(client, outpostId, onOpen);
  const openPanes = useContext(OpenPanes);
  const [search, setSearch] = useState("");
  const quests = inOutpostOf(data?.missions ?? [], outpostId, "Quest");
  const groups = questGroupsOf(quests, data?.workspaces ?? [], { grouping: "status", search });
  const now = Date.now();
  return (
    <ScrollView
      contentContainerStyle={[local.list, isTouch && local.touchList]}
      keyboardShouldPersistTaps="handled"
      style={local.page}
    >
      <View style={local.head}>
        <SearchField
          isCompact={!isTouch}
          label="Search quests"
          onChange={setSearch}
          style={local.search}
          value={search}
        />
        {hasNewButton && (
          <Button isDisabled={isStarting} label="New quest" mark={<PlusMark />} onPress={() => void start()} />
        )}
      </View>
      {failure !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {failure}
        </Text>
      )}
      {error !== null && <Text style={styles.error}>{error}</Text>}
      {data !== null && groups.length === 0 && (
        <Text style={styles.muted}>{search.trim() === "" ? "No quests yet." : "No quest has that title."}</Text>
      )}
      <RowSections
        sections={groups.map((group) => ({
          id: group.id,
          label: group.title,
          rows: group.rows.map(({ quest }) => ({
            key: quest.id,
            node: (
              <ListedQuest
                client={client}
                isOpen={quest.id === openMission || openPanes.has(quest.topThreadId)}
                isTouch={isTouch}
                now={now}
                onOpen={() => onOpen(quest.id)}
                quest={quest}
              />
            ),
          })),
        }))}
      />
    </ScrollView>
  );
}

function PlusMark() {
  const { colors } = useTheme();
  return <PhoneIcon color={colors.onAccent} name="plus" size={16} />;
}

/** One quest's row: its state, title, latest words and age, with a secondary-click menu (and a touch menu button). */
function ListedQuest({
  client,
  isOpen,
  isTouch,
  now,
  onOpen,
  quest,
}: {
  client: ServiceClient;
  isOpen: boolean;
  isTouch: boolean;
  now: number;
  onOpen: () => void;
  quest: MissionSummary;
}) {
  const styles = useStyles();
  const local = useChannelListStyles();
  const ending = useEnding(client, quest, isOpen);
  // Secondary-click handles row actions on web; touch and wide native screens keep the menu button.
  const hasRowMenu = isTouch || Platform.OS !== "web";
  return (
    <View>
      <QuestMenuArea client={client} ending={ending} onOpen={onOpen} quest={quest}>
        <GroupedRow
          accessibilityLabel={`Open quest: ${quest.title}, ${stateLabels[quest.state]}`}
          aside={
            !hasRowMenu || ending.isBusy || ending.pending !== null ? null : (
              <ActionMenu
                accessibilityLabel={`Actions for ${quest.title}`}
                actions={questMenuActionsOf(quest, {
                  archive: () => ending.start("Archived"),
                  markDone: () => ending.start("Fulfilled"),
                  markNotDone: () =>
                    void ending.run(() => client.request({ _tag: "ReopenMission", missionId: quest.id })),
                })}
                {...(isTouch ? { buttonStyle: mobileIconTarget } : {})}
                width={220}
              />
            )
          }
          isCurrent={isOpen}
          lead={<StateMark size={14} state={quest.state} />}
          note={questNoteOf(quest)}
          onPress={onOpen}
          title={quest.title}
          trailing={<Text style={local.age}>{shortAgoOf(quest.lastActivityAt, now)}</Text>}
        />
      </QuestMenuArea>
      <EndingConfirmation ending={ending} />
      {ending.error !== null && (
        <Text accessibilityRole="alert" style={[styles.error, local.rowError]}>
          {ending.error}
        </Text>
      )}
    </View>
  );
}
