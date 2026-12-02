import type { MissionId, MissionSummary } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { stateLabels } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";
import { useRealmSidebarStyles } from "./realmSidebarStyles";

/** Props for the Pinned Arrangements section of the Realm sidebar. */
export type PinnedSectionProps = {
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly onOpenMission: (missionId: MissionId) => void;
  /** Removes only the shortcut; the Unpin button is left out when it is not given. */
  readonly onUnpin?: ((missionId: MissionId) => void) | undefined;
  readonly selectedMissionId: MissionId | null;
};

/** One small row per Pin: the quest, its rolled-up state (the worst of its panes), its place, and a button that unpins it. */
export function PinnedSection({ missions, onOpenMission, onUnpin, selectedMissionId }: PinnedSectionProps) {
  const styles = useRealmSidebarStyles();
  return (
    <View style={styles.pinsSection}>
      <Text style={styles.heading}>Pinned</Text>
      {missions.length === 0 ? (
        <Text style={styles.hint}>Nothing pinned.</Text>
      ) : (
        missions.map((mission) => {
          const isSelected = selectedMissionId === mission.id;
          const placeLabel = mission.workspaceName ?? "Borderlands";
          const errandCount = Math.max(0, mission.threadCount - 1);
          const errandLabel = errandCount === 1 ? "1 errand" : `${errandCount} errands`;
          const pinLabel = [
            mission.title,
            stateLabels[mission.state],
            placeLabel,
            ...(errandCount > 0 ? [errandLabel] : []),
          ].join(", ");
          return (
            <View key={mission.id} style={[styles.pinRow, isSelected && styles.selected]}>
              <Pressable
                accessibilityLabel={pinLabel}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => onOpenMission(mission.id)}
                style={(state) => [styles.pinMain, handCursor, isHovered(state) && styles.hovered]}
              >
                <StateIndicator state={mission.state} />
                <Text numberOfLines={1} style={[styles.pinTitle, isSelected && styles.selectedText]}>
                  {mission.title}
                </Text>
                <Text numberOfLines={1} style={styles.muted}>
                  {placeLabel}
                </Text>
              </Pressable>
              {onUnpin === undefined ? null : (
                <Pressable
                  accessibilityLabel={`Unpin ${mission.title}`}
                  accessibilityRole="button"
                  hitSlop={6}
                  onPress={() => onUnpin(mission.id)}
                  style={handCursor}
                >
                  <Text style={styles.muted}>Unpin</Text>
                </Pressable>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}
