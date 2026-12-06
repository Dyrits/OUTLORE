import type { MissionId, MissionSummary, ThreadId, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { listedErrandsOf } from "../../conversation/errandRoster";
import type { ServiceClient } from "../../foundation/client";
import { fontSizes, fonts, makeThemedStyles, radii, useTheme } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import type { Destination } from "../../quests/questMove";
import { handCursor, isHovered } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";
import { DragSource } from "../questDrag";
import { moveDestinationsOf } from "./outpostTreeRules";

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

const useQuestRowStyles = makeThemedStyles((colors) => ({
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
  menu: {
    backgroundColor: colors.canvas,
    borderColor: colors.edge,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 2,
    marginLeft: 20,
    marginTop: 2,
    padding: 4,
  },
  menuButton: {
    alignItems: "center",
    borderRadius: radii.sm,
    height: 22,
    justifyContent: "center",
    width: 22,
  },
  menuItem: { borderRadius: radii.sm, paddingHorizontal: 8, paddingVertical: 4 },
  menuItemText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  menuTitle: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 2,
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
        <View accessibilityLabel={`Move ${mission.title} to`} accessibilityRole="menu" style={local.menu}>
          <Text style={local.menuTitle}>Move to</Text>
          {destinations.map((destination) => (
            <Pressable
              accessibilityLabel={`Move to ${destination.name}`}
              accessibilityRole="menuitem"
              key={destination.id ?? "borderlands"}
              onPress={() => {
                setIsMenuOpen(false);
                onMoveTo(mission, destination);
              }}
              style={(state) => [
                local.menuItem,
                handCursor,
                isHovered(state) && { backgroundColor: colors.controlHover },
              ]}
            >
              <Text numberOfLines={1} style={local.menuItemText}>
                {destination.name}
              </Text>
            </Pressable>
          ))}
        </View>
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
