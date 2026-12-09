import type { MissionId, MissionSummary, ThreadId, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { listedErrandsOf } from "../../conversation/errandRoster";
import type { ServiceClient } from "../../foundation/client";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import type { Destination } from "../../quests/questMove";
import { handCursor, isHovered } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";
import { DragSource } from "../questDrag";
import { moveDestinationsOf } from "./outpostTreeRules";
import { TreeActionMenu } from "./treeActionMenu";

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

const useQuestRowStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  arrow: {
    alignItems: "center",
    borderRadius: radii.sm,
    height: 20,
    justifyContent: "center",
    width: 18,
  },
  arrowText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  errandList: { gap: 1, paddingLeft: 20 },
  errandRow: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 6,
    minHeight: 26,
    paddingHorizontal: 8,
  },
  errandTitle: { color: colors.textSecondary, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  menuButton: {
    alignItems: "center",
    borderRadius: radii.sm,
    height: 22,
    justifyContent: "center",
    width: 22,
  },
  questMain: { alignItems: "center", flex: 1, flexDirection: "row", gap: 6, minWidth: 0, paddingVertical: 4 },
  questRow: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 4,
    minHeight: 28,
    paddingHorizontal: 6,
  },
  questTitle: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.sm },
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
  const { colors } = useTheme();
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
        <View style={[local.questRow, isSelected && { backgroundColor: colors.controlActive }]}>
          {hasErrands ? (
            <Pressable
              accessibilityLabel={`${isOpen ? "Collapse" : "Expand"} errands of ${mission.title}`}
              accessibilityRole="button"
              aria-expanded={isOpen}
              onPress={onToggleOpen}
              style={(state) => [local.arrow, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
            >
              <Text style={local.arrowText}>{isOpen ? "▾" : "▸"}</Text>
            </Pressable>
          ) : (
            <View style={local.arrow} />
          )}
          <Pressable
            accessibilityLabel={mission.title}
            accessibilityRole="button"
            onPress={() => onOpenQuest(mission.id)}
            style={(state) => [local.questMain, handCursor, isHovered(state) && { opacity: 0.85 }]}
          >
            <StateIndicator state={mission.state} />
            <Text numberOfLines={1} style={local.questTitle}>
              {mission.title}
            </Text>
          </Pressable>
          {destinations.length > 0 && (
            <Pressable
              accessibilityLabel={`Move ${mission.title}`}
              accessibilityRole="button"
              aria-expanded={isMenuOpen}
              onPress={() => setIsMenuOpen((current) => !current)}
              style={(state) => [
                local.menuButton,
                handCursor,
                isHovered(state) && { backgroundColor: colors.controlHover },
              ]}
            >
              <Text style={local.arrowText}>⋯</Text>
            </Pressable>
          )}
        </View>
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
            <Pressable
              accessibilityLabel={errand.title}
              accessibilityRole="button"
              key={errand.id}
              onPress={() => onOpenErrand(mission.id, errand.id)}
              style={(state) => [
                local.errandRow,
                handCursor,
                activeThreadId === errand.id && { backgroundColor: colors.controlActive },
                isHovered(state) && { backgroundColor: colors.controlHover },
              ]}
            >
              <StateIndicator state={errand.shownState} />
              <Text numberOfLines={1} style={local.errandTitle}>
                {errand.title}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
