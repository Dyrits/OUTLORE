import type { MissionId, MissionSummary, ThreadId, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { Text, View } from "react-native";
import { listedErrandsOf } from "../../conversation/errandRoster";
import type { ServiceClient } from "../../foundation/client";
import { fontSizes, makeThemedStyles } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import type { Destination } from "../../quests/questMove";
import { StateIndicator } from "../../ui/stateMarks";
import { QuestContextMenu } from "../questContextMenu";
import { DragSource } from "../questDrag";
import { moveDestinationsOf } from "./outpostTreeRules";
import { TreeActionMenu } from "./treeActionMenu";
import { TreeRow } from "./treeRow";
import { questNoteOf } from "./treeRowRules";

/** Props for one quest row and its lazily loaded errands inside an unfolded Outpost. */
export type OutpostQuestRowProps = {
  readonly activeMissionId: MissionId | null;
  readonly activeThreadId: ThreadId | null;
  readonly client: ServiceClient;
  /** Whether no quest follows, so the trail ends at this row's mark. */
  readonly isLast: boolean;
  readonly isOpen: boolean;
  readonly mission: MissionSummary;
  /** The time the row's note counts from. */
  readonly now: number;
  readonly onMoveTo: (mission: MissionSummary, destination: Destination) => void;
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onOpenQuest: (missionId: MissionId) => void;
  readonly onToggleOpen: () => void;
  readonly outposts: ReadonlyArray<{ readonly id: WorkspaceId; readonly name: string }>;
};

const useQuestRowStyles = makeThemedStyles((colors, { fonts }) => ({
  errandList: { gap: 1, paddingLeft: 20 },
  note: { color: colors.textMuted, flexShrink: 0, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  // The muted and secondary colors fall under their contrast floor on the chosen row's fill.
  noteSelected: { color: colors.text },
  noteWaiting: { color: colors.text, fontWeight: "600" },
  // The trail: dashed pieces above and below each quest's mark, which tie the quests to their Outpost.
  trailAbove: { gap: 2, position: "absolute", top: -4 },
  trailBelow: { bottom: -4, gap: 2, position: "absolute" },
  // Drawn piece by piece: Android does not draw a dashed border on one side only.
  trailDash: { backgroundColor: colors.edge, height: 3, width: 1 },
  trailMark: { alignItems: "center", height: 20, justifyContent: "center", width: 12 },
}));

/** One quest row inside an unfolded Outpost, with lazy errand loading (`ReadThreadTree`) and a "Move to" menu. */
export function OutpostQuestRow({
  activeMissionId,
  activeThreadId,
  client,
  isLast,
  isOpen,
  mission,
  now,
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
  const note = questNoteOf(mission.state, mission.lastActivityAt, now);

  return (
    <View>
      <QuestContextMenu
        client={client}
        destinations={destinations}
        isShown={activeMissionId === mission.id}
        onMoveTo={(destination) => onMoveTo(mission, destination)}
        onOpen={() => onOpenQuest(mission.id)}
        quest={mission}
      >
        <DragSource missionId={mission.id}>
          <TreeRow
            density="quest"
            fold={{ isOpen, name: `errands of ${mission.title}`, onToggle: hasErrands ? onToggleOpen : null }}
            isSelected={isSelected}
            label={`${mission.title}, ${note}`}
            mark={
              <View style={local.trailMark}>
                <View style={local.trailAbove}>
                  <View style={local.trailDash} />
                  <View style={local.trailDash} />
                </View>
                <StateIndicator state={mission.state} />
                {!isLast && (
                  <View style={local.trailBelow}>
                    <View style={local.trailDash} />
                    <View style={local.trailDash} />
                  </View>
                )}
              </View>
            }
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
            trailing={
              <Text
                style={[
                  local.note,
                  isSelected && local.noteSelected,
                  mission.state === "Attention" && local.noteWaiting,
                ]}
              >
                {note}
              </Text>
            }
          />
        </DragSource>
      </QuestContextMenu>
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
