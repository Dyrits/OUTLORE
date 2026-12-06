import type { MissionId, MissionList, MissionSummary, RealmId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../../foundation/client";
import { fontSizes, fonts, makeThemedStyles, radii, useTheme } from "../../foundation/theme";
import { MoveQuestModal } from "../../quests/moveQuestModal";
import { type Destination, noOutpostDestination } from "../../quests/questMove";
import { handCursor, isHovered } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";
import { DropTarget, OutpostDragSource } from "../questDrag";
import { movedOutpostIdsOf, outpostOrderOf, reorderedOutpostIdsOf } from "./outpostOrder";
import { outpostPinLabelOf } from "./outpostPinRules";
import { OutpostQuestRow } from "./outpostTreeRows";
import {
  type OutpostFolds,
  outpostDotOf,
  type PendingQuestMove,
  pendingQuestMoveOf,
  readOutpostFolds,
  saveOutpostFolds,
  toggledIdOf,
} from "./outpostTreeRules";

type ListedOutpost = MissionList["workspaces"][number];

/** Props for the wide sidebar's Outposts view (tasks 21 and 22). */
export type OutpostTreeProps = {
  readonly activeChannelId: WorkspaceId | null | undefined;
  readonly activeMissionId: MissionId | null;
  readonly activeThreadId: ThreadId | null;
  readonly client: ServiceClient;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly onNewOutpost: () => void;
  readonly onOpenBorderlands: () => void;
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onOpenOutpost: (outpost: ListedOutpost) => void;
  readonly onOpenQuest: (missionId: MissionId) => void;
  readonly onPinOutpost: (outpostId: WorkspaceId, isPinned: boolean) => void;
  readonly onReorderOutposts: (workspaceIds: ReadonlyArray<WorkspaceId>) => void;
  readonly outposts: ReadonlyArray<ListedOutpost>;
  readonly realmId: RealmId;
};

const useTreeStyles = makeThemedStyles((colors) => ({
  arrow: { alignItems: "center", borderRadius: radii.sm, height: 22, justifyContent: "center", width: 20 },
  arrowText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  divider: { backgroundColor: colors.edge, height: 1, marginHorizontal: 8, marginVertical: 6 },
  heading: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 4,
    minHeight: 30,
    paddingHorizontal: 6,
  },
  headingMain: { alignItems: "center", flex: 1, flexDirection: "row", gap: 6, minWidth: 0, paddingVertical: 4 },
  list: { gap: 2 },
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
  menuButton: { alignItems: "center", borderRadius: radii.sm, height: 22, justifyContent: "center", width: 22 },
  menuItem: { borderRadius: radii.sm, paddingHorizontal: 8, paddingVertical: 4 },
  menuItemText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  name: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "500" },
  newRow: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    minHeight: 28,
    paddingHorizontal: 10,
  },
  newText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  pinMark: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  quests: { gap: 1, paddingLeft: 14 },
}));

/**
 * Lists the Realm's Outposts (pinned first, each with a status dot, fold arrow, drag reorder and menu), a New Outpost
 * row, and the Borderlands below a dividing line.
 */
export function OutpostTree({
  activeChannelId,
  activeMissionId,
  activeThreadId,
  client,
  missions,
  onNewOutpost,
  onOpenBorderlands,
  onOpenErrand,
  onOpenOutpost,
  onOpenQuest,
  onPinOutpost,
  onReorderOutposts,
  outposts,
  realmId,
}: OutpostTreeProps) {
  const { colors } = useTheme();
  const local = useTreeStyles();
  const [folds, setFolds] = useState<OutpostFolds>(() => readOutpostFolds(realmId));
  const [menuOutpostId, setMenuOutpostId] = useState<WorkspaceId | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingQuestMove | null>(null);

  useEffect(() => {
    setFolds(readOutpostFolds(realmId));
    setMenuOutpostId(null);
  }, [realmId]);

  const updateFolds = (next: OutpostFolds) => {
    setFolds(next);
    saveOutpostFolds(realmId, next);
  };

  const ordered = outpostOrderOf(outposts);
  const nonRituals = missions.filter((mission) => mission.ritual === null);
  const borderlandsQuests = nonRituals.filter((mission) => mission.workspaceId === null);
  const borderlandsDot = outpostDotOf(borderlandsQuests);

  const requestMove = (mission: MissionSummary, destination: Destination) => {
    const move = pendingQuestMoveOf(mission, destination);
    if (move !== null) setPendingMove(move);
  };

  const dropQuestOn = (missionId: string, destination: Destination) => {
    const mission = nonRituals.find((candidate) => candidate.id === missionId);
    if (mission !== undefined) requestMove(mission, destination);
  };

  const renderQuestList = (quests: ReadonlyArray<MissionSummary>) => (
    <View style={local.quests}>
      {quests.map((mission) => (
        <OutpostQuestRow
          activeMissionId={activeMissionId}
          activeThreadId={activeThreadId}
          client={client}
          isOpen={folds.openQuests.includes(mission.id)}
          key={mission.id}
          mission={mission}
          onMoveTo={requestMove}
          onOpenErrand={onOpenErrand}
          onOpenQuest={onOpenQuest}
          onToggleOpen={() => updateFolds({ ...folds, openQuests: toggledIdOf(folds.openQuests, mission.id) })}
          outposts={ordered}
        />
      ))}
    </View>
  );

  return (
    <View style={local.list}>
      {ordered.map((outpost) => {
        const quests = nonRituals.filter((mission) => mission.workspaceId === outpost.id);
        const dot = outpostDotOf(quests);
        const isOpen = folds.openOutposts.includes(outpost.id);
        const isPinned = (outpost.pinnedAt ?? null) !== null;
        const moveUpIds = movedOutpostIdsOf(ordered, outpost.id, "up");
        const moveDownIds = movedOutpostIdsOf(ordered, outpost.id, "down");
        const isSelected = activeChannelId === outpost.id && activeMissionId === null;
        return (
          <DropTarget
            key={outpost.id}
            onDropOutpost={(draggedId, side) => {
              const next = reorderedOutpostIdsOf(ordered, draggedId, outpost.id, side);
              if (next !== null) onReorderOutposts(next);
            }}
            onDropQuest={(missionId) => dropQuestOn(missionId, { id: outpost.id, name: outpost.name })}
          >
            <OutpostDragSource outpostId={outpost.id}>
              <View style={[local.heading, isSelected && { backgroundColor: colors.controlActive }]}>
                <Pressable
                  accessibilityLabel={`${isOpen ? "Collapse" : "Expand"} ${outpost.name}`}
                  accessibilityRole="button"
                  aria-expanded={isOpen}
                  onPress={() => updateFolds({ ...folds, openOutposts: toggledIdOf(folds.openOutposts, outpost.id) })}
                  style={(state) => [
                    local.arrow,
                    handCursor,
                    isHovered(state) && { backgroundColor: colors.controlHover },
                  ]}
                >
                  <Text style={local.arrowText}>{isOpen ? "▾" : "▸"}</Text>
                </Pressable>
                <Pressable
                  accessibilityLabel={outpost.name}
                  accessibilityRole="button"
                  onPress={() => onOpenOutpost(outpost)}
                  style={(state) => [local.headingMain, handCursor, isHovered(state) && { opacity: 0.85 }]}
                >
                  {dot !== null && <StateIndicator state={dot} />}
                  <Text numberOfLines={1} style={local.name}>
                    {outpost.name}
                  </Text>
                  {isPinned && <Text style={local.pinMark}>•</Text>}
                </Pressable>
                <Pressable
                  accessibilityLabel={`${outpost.name} actions`}
                  accessibilityRole="button"
                  aria-expanded={menuOutpostId === outpost.id}
                  onPress={() => setMenuOutpostId((current) => (current === outpost.id ? null : outpost.id))}
                  style={(state) => [
                    local.menuButton,
                    handCursor,
                    isHovered(state) && { backgroundColor: colors.controlHover },
                  ]}
                >
                  <Text style={local.arrowText}>⋯</Text>
                </Pressable>
              </View>
            </OutpostDragSource>
            {menuOutpostId === outpost.id && (
              <View accessibilityLabel={`${outpost.name} menu`} accessibilityRole="menu" style={local.menu}>
                <Pressable
                  accessibilityLabel={outpostPinLabelOf(outpost.name, isPinned)}
                  accessibilityRole="menuitem"
                  onPress={() => {
                    setMenuOutpostId(null);
                    onPinOutpost(outpost.id, !isPinned);
                  }}
                  style={(state) => [
                    local.menuItem,
                    handCursor,
                    isHovered(state) && { backgroundColor: colors.controlHover },
                  ]}
                >
                  <Text style={local.menuItemText}>{isPinned ? "Unpin" : "Pin"}</Text>
                </Pressable>
                {moveUpIds !== null && (
                  <Pressable
                    accessibilityLabel={`Move ${outpost.name} up`}
                    accessibilityRole="menuitem"
                    onPress={() => {
                      setMenuOutpostId(null);
                      onReorderOutposts(moveUpIds);
                    }}
                    style={(state) => [
                      local.menuItem,
                      handCursor,
                      isHovered(state) && { backgroundColor: colors.controlHover },
                    ]}
                  >
                    <Text style={local.menuItemText}>Move up</Text>
                  </Pressable>
                )}
                {moveDownIds !== null && (
                  <Pressable
                    accessibilityLabel={`Move ${outpost.name} down`}
                    accessibilityRole="menuitem"
                    onPress={() => {
                      setMenuOutpostId(null);
                      onReorderOutposts(moveDownIds);
                    }}
                    style={(state) => [
                      local.menuItem,
                      handCursor,
                      isHovered(state) && { backgroundColor: colors.controlHover },
                    ]}
                  >
                    <Text style={local.menuItemText}>Move down</Text>
                  </Pressable>
                )}
              </View>
            )}
            {isOpen && quests.length > 0 && renderQuestList(quests)}
          </DropTarget>
        );
      })}

      <Pressable
        accessibilityLabel="New Outpost"
        accessibilityRole="button"
        onPress={onNewOutpost}
        style={(state) => [local.newRow, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
      >
        <Text style={local.newText}>+ New Outpost</Text>
      </Pressable>

      <View style={local.divider} />

      <DropTarget onDropQuest={(missionId) => dropQuestOn(missionId, { ...noOutpostDestination, name: "Borderlands" })}>
        <View
          style={[
            local.heading,
            activeChannelId === null && activeMissionId === null && { backgroundColor: colors.controlActive },
          ]}
        >
          <Pressable
            accessibilityLabel={`${folds.isBorderlandsOpen ? "Collapse" : "Expand"} Borderlands`}
            accessibilityRole="button"
            aria-expanded={folds.isBorderlandsOpen}
            onPress={() => updateFolds({ ...folds, isBorderlandsOpen: !folds.isBorderlandsOpen })}
            style={(state) => [local.arrow, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
          >
            <Text style={local.arrowText}>{folds.isBorderlandsOpen ? "▾" : "▸"}</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Borderlands"
            accessibilityRole="button"
            onPress={onOpenBorderlands}
            style={(state) => [local.headingMain, handCursor, isHovered(state) && { opacity: 0.85 }]}
          >
            {borderlandsDot !== null && <StateIndicator state={borderlandsDot} />}
            <Text numberOfLines={1} style={local.name}>
              Borderlands
            </Text>
          </Pressable>
        </View>
        {folds.isBorderlandsOpen && borderlandsQuests.length > 0 && renderQuestList(borderlandsQuests)}
      </DropTarget>

      {pendingMove !== null && (
        <MoveQuestModal
          confirmation={pendingMove.confirmation}
          onCancel={() => setPendingMove(null)}
          onConfirm={() =>
            client.request({
              _tag: "MoveQuest",
              missionId: pendingMove.mission.id,
              outpostId: pendingMove.destination.id,
            })
          }
        />
      )}
    </View>
  );
}
