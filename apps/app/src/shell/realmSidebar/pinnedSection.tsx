import type { MissionId, MissionSummary } from "@outlore/contracts";
import { Text, View } from "react-native";
import { type PinPanes, PinRow } from "./pinRow";
import { useRealmSidebarStyles } from "./realmSidebarStyles";

/** Props for the Pinned Arrangements section of the Realm sidebar. */
export type PinnedSectionProps = {
  /** Whether the section is touched rather than clicked, as in the phone's side menu. */
  readonly isTouch?: boolean | undefined;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly onOpenMission: (missionId: MissionId) => void;
  /** Removes only the shortcut; the Unpin button is left out when it is not given. */
  readonly onUnpin?: ((missionId: MissionId) => void) | undefined;
  /** Where the device's Arrangements are read from; without it every Pin is a plain row. */
  readonly panes?: PinPanes | undefined;
  readonly selectedMissionId: MissionId | null;
};

/** One small row for each Pin: the quest, a map of its panes on this device, its state, its place, and Unpin. */
export function PinnedSection({
  isTouch,
  missions,
  onOpenMission,
  onUnpin,
  panes,
  selectedMissionId,
}: PinnedSectionProps) {
  const styles = useRealmSidebarStyles();
  return (
    <View style={styles.pinsSection}>
      <Text style={styles.heading}>Pinned</Text>
      {missions.length === 0 ? (
        <Text style={styles.hint}>Nothing pinned.</Text>
      ) : (
        missions.map((mission) => (
          <PinRow
            isSelected={selectedMissionId === mission.id}
            isTouch={isTouch}
            key={mission.id}
            mission={mission}
            onOpenMission={onOpenMission}
            onUnpin={onUnpin}
            panes={panes}
          />
        ))
      )}
    </View>
  );
}
