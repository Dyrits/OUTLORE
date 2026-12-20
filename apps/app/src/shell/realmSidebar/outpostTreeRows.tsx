import type { MissionId, MissionSummary, ThreadId, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { View } from "react-native";
import { listedErrandsOf } from "../../conversation/errandRoster";
import type { ServiceClient } from "../../foundation/client";
import { makeThemedStyles } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import type { Destination } from "../../quests/questMove";
import { StateIndicator } from "../../ui/stateMarks";
import { DragSource } from "../questDrag";
import { moveDestinationsOf } from "./outpostTreeRules";
import { TreeActionMenu } from "./treeActionMenu";
import { TreeRow } from "./treeRow";

/** Props for one quest row and its lazily loaded errands inside an unfolded Outpost. */
export type OutpostQuestRowProps = {
  readonly activeMissionId: MissionId | null;
  readonly activeThreadId: ThreadId | null;
  readonly client: ServiceClient;
  readonly isOpen: boolean;
  readonly mission: MissionSummary;
  readonly onMoveTo: (mission: MissionSummary, destination: Destination) => void;
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onOpenQuest: (missionId: MissionId) => void;
  readonly onToggleOpen: () => void;
  readonly outposts: ReadonlyArray<{ readonly id: WorkspaceId; readonly name: string }>;
};

const useQuestRowStyles = makeThemedStyles(() => ({
  errandList: { gap: 1, paddingLeft: 20 },
}));

/** One quest row inside an unfolded Outpost, with lazy errand loading (`ReadThreadTree`) and a "Move to" menu. */
export function OutpostQuestRow({
  activeMissionId,
  activeThreadId,
  client,
  isOpen,
  mission,
  onMoveTo,
  onOpenErrand,
  onOpenQuest,
  onToggleOpen,
  outposts,
}: OutpostQuestRowProps) {
  const local = useQuestRowStyles();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const hasErrands = mission.threadCount > 1;
  // Errands are fetched only while this quest row is unfolded (task 21).
  const { data: threads } = useServiceQuery(
    client,
    hasErrands && isOpen ? { _tag: "ReadThreadTree", missionId: mission.id } : null,
  );
  const errands = threads === null ? [] : listedErrandsOf(threads);
  const destinations = moveDestinationsOf(outposts, mission.workspaceId);
  const isSelected = activeMissionId === mission.id && activeThreadId === null;

  return (
    <View>
      <DragSource missionId={mission.id}>
        <TreeRow
          density="quest"
          fold={{ isOpen, name: `errands of ${mission.title}`, onToggle: hasErrands ? onToggleOpen : null }}
          isSelected={isSelected}
          label={mission.title}
          mark={<StateIndicator state={mission.state} />}
          menu={
            destinations.length > 0
              ? {
                  isOpen: isMenuOpen,
                  label: `Move ${mission.title}`,
                  onToggle: () => setIsMenuOpen((current) => !current),
                }
              : null
          }
          onPress={() => onOpenQuest(mission.id)}
          title={mission.title}
        />
      </DragSource>
      {isMenuOpen && destinations.length > 0 && (
        <TreeActionMenu
          accessibilityLabel={`Move ${mission.title} to`}
          items={destinations.map((destination) => ({
            accessibilityLabel: `Move to ${destination.name}`,
            key: destination.id ?? "borderlands",
            label: destination.name,
            onPress: () => {
              setIsMenuOpen(false);
              onMoveTo(mission, destination);
            },
          }))}
          title="Move to"
        />
      )}
      {hasErrands && isOpen && errands.length > 0 && (
        <View style={local.errandList}>
          {errands.map((errand) => (
            <TreeRow
              density="errand"
              isSelected={activeThreadId === errand.id}
              key={errand.id}
              label={errand.title}
              mark={<StateIndicator state={errand.shownState} />}
              onPress={() => onOpenErrand(mission.id, errand.id)}
              title={errand.title}
            />
          ))}
        </View>
      )}
    </View>
  );
}
