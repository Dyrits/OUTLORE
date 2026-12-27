import type { MissionId, MissionSummary, Ritual, RitualCard, WorkspaceId } from "@outlore/contracts";
import { useContext, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { OpenPanes } from "../conversation/replyLine";
import type { ServiceClient } from "../foundation/client";
import { inOutpostOf } from "../foundation/outpostFilter";
import { listedMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useChannelListing } from "../realms";
import { newRitualButtonTargetOf } from "../rituals/newRitualButton";
import { outpostArchivedNotice, RitualSwitch, RunNowButton } from "../rituals/ritualCard";
import { useRitualFormNavigation } from "../rituals/ritualFormNavigation";
import { scheduleLabelOf } from "../rituals/ritualLabels";
import { Button } from "../ui/button";
import { Toggle } from "../ui/controls";
import { StateMark } from "../ui/stateMarks";
import { isRitualRowStacked, ritualMarkStateOf, ritualRunNoteOf } from "./channelListRules";
import { useChannelListStyles } from "./channelListStyles";
import { GroupedRow, RowGroup } from "./groupedList";
import { PhoneIcon } from "./phoneIcons";
import { latestFirstOf } from "./questRecency";

/**
 * The Rituals tab lists the Rituals of the channel's Outpost, or of the Borderlands: when each runs and how its last
 * run went, with Run now and its on or off switch. Pressing a row opens the Ritual in the next pane.
 */
export function ChannelRituals({
  client,
  isTouch = false,
  onOpen,
  openMission,
  outpostId,
}: {
  client: ServiceClient;
  isTouch?: boolean;
  onOpen: (missionId: MissionId) => void;
  openMission?: MissionId | undefined;
  outpostId: WorkspaceId | null;
}) {
  const styles = useStyles();
  const local = useChannelListStyles();
  const { colors } = useTheme();
  const { data, error } = useChannelListing(client, listedMissions, outpostId);
  // The switch writes the whole Ritual back, which the mission's record does not carry.
  const { data: rituals, error: ritualsError } = useServiceQuery(client, { _tag: "ListRituals" });
  const [width, setWidth] = useState(0);
  const isStacked = isRitualRowStacked({ isTouch, width });
  const { open: openRitualForm } = useRitualFormNavigation();
  const openPanes = useContext(OpenPanes);
  const missions = latestFirstOf(inOutpostOf(data?.missions ?? [], outpostId, "Ritual"));
  // What the New Ritual button opens: the Outpost the channel belongs to, named by id so one without a folder works too.
  const ritualTarget = newRitualButtonTargetOf({ isTouch, outpostId, workspaces: data?.workspaces ?? [] });
  const now = Date.now();
  return (
    <ScrollView
      contentContainerStyle={[local.list, isTouch && local.touchList]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={local.page}
    >
      <View style={local.head}>
        <Text style={local.intro}>Scheduled instructions that run as errands.</Text>
        {ritualTarget !== null && (
          <Button
            isPrimary={false}
            label="New Ritual"
            mark={<PhoneIcon color={colors.text} name="plus" size={16} />}
            onPress={() => openRitualForm(ritualTarget)}
          />
        )}
      </View>
      {error !== null && <Text style={styles.error}>{error}</Text>}
      {ritualsError !== null && <Text style={styles.error}>{ritualsError}</Text>}
      {data !== null && missions.length === 0 && <Text style={styles.muted}>No Rituals yet.</Text>}
      {missions.length > 0 && (
        <RowGroup>
          {missions.map((mission) =>
            mission.ritual === null ? null : (
              <ListedRitual
                card={mission.ritual}
                client={client}
                isOpen={mission.id === openMission || openPanes.has(mission.topThreadId)}
                isStacked={isStacked}
                key={mission.id}
                mission={mission}
                now={now}
                onOpen={() => onOpen(mission.id)}
                ritual={rituals?.find((each) => each.missionId === mission.id)}
              />
            ),
          )}
        </RowGroup>
      )}
    </ScrollView>
  );
}

/** One Ritual's row. The switch waits for the whole Ritual to be read, and stays off where its Outpost is archived. */
function ListedRitual({
  card,
  client,
  isOpen,
  isStacked,
  mission,
  now,
  onOpen,
  ritual,
}: {
  card: RitualCard;
  client: ServiceClient;
  isOpen: boolean;
  /** Whether the list is too narrow for Run now and the switch to stand beside the name. */
  isStacked: boolean;
  mission: MissionSummary;
  now: number;
  onOpen: () => void;
  ritual: Ritual | undefined;
}) {
  const styles = useStyles();
  const local = useChannelListStyles();
  const [error, setError] = useState<string | null>(null);
  const run = ritualRunNoteOf(card, mission.state, now);
  const schedule = scheduleLabelOf(card.schedule);
  const isArchived = ritual?.isOutpostArchived === true;
  // The two reads refresh apart, so the switch is named by the value it shows.
  const switchLabel = `${mission.title} is ${(ritual?.isOn ?? card.isOn) ? "on" : "off"}`;
  const controls = (
    <View style={[local.controls, isStacked && local.controlsBelow]}>
      <RunNowButton
        client={client}
        isBlocked={isArchived}
        isUnderway={card.lastRunState === "Underway"}
        label={`Run now: ${mission.title}`}
        onError={setError}
        ritualId={card.id}
      />
      {ritual === undefined ? (
        <Toggle isDisabled label={switchLabel} onValueChange={() => {}} value={card.isOn} />
      ) : (
        <RitualSwitch client={client} isDisabled={isArchived} label={switchLabel} onError={setError} ritual={ritual} />
      )}
    </View>
  );
  return (
    <View>
      <GroupedRow
        accessibilityLabel={`Ritual: ${mission.title}, ${schedule}, ${run}`}
        isCurrent={isOpen}
        lead={<StateMark size={14} state={ritualMarkStateOf(card, mission.state)} />}
        note={isStacked ? `${schedule}, ${run}` : schedule}
        noteLines={isStacked ? 2 : 1}
        onPress={onOpen}
        title={mission.title}
        {...(isStacked ? {} : { aside: controls, trailing: <Text style={local.age}>{run}</Text> })}
      />
      {isStacked && controls}
      {isArchived && <Text style={[styles.muted, local.rowError]}>{outpostArchivedNotice}</Text>}
      {error !== null && (
        <Text accessibilityRole="alert" style={[styles.error, local.rowError]}>
          {error}
        </Text>
      )}
    </View>
  );
}
