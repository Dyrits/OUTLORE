import type { MissionId, MissionList, MissionSummary, RealmId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../../foundation/client";
import { inOutpostOf } from "../../foundation/outpostFilter";
import { rowTintsOf } from "../../foundation/rowTints";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { useMinuteNow } from "../../foundation/useMinuteNow";
import { MoveQuestModal } from "../../quests/moveQuestModal";
import { type Destination, noOutpostDestination } from "../../quests/questMove";
import { ContextMenuArea } from "../../ui/contextMenuArea";
import { handCursor, isHovered } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";
import { DropTarget } from "../questDrag";
import { useStartQuest } from "../useStartQuest";
import { isOutpostOnShow } from "./outpostContextRules";
import { OutpostHeadingRow } from "./outpostHeadingRow";
import { movedOutpostIdsOf, outpostOrderOf, reorderedOutpostIdsOf } from "./outpostOrder";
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
import { StartFailure } from "./startFailure";
import { TreeRow } from "./treeRow";

type ListedOutpost = MissionList["workspaces"][number];

/** Props for the wide sidebar's Outposts view (tasks 21 and 22). */
export type OutpostTreeProps = {
  readonly activeChannelId: string | null | undefined;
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

const useTreeStyles = makeThemedStyles((colors, { fonts, isCompact, radii }) => ({
  // The Borderlands stand apart under a line.
  gap: { borderBottomColor: colors.border, borderBottomWidth: 1, height: 8, marginBottom: 8, marginHorizontal: 10 },
  list: { gap: 2 },
  newRow: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    minHeight: isCompact ? 24 : 28,
    paddingHorizontal: 10,
  },
  newText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  quests: { gap: 1, paddingLeft: 14 },
}));

/**
 * Lists the Realm's Outposts (pinned first, each with a status dot, fold arrow, drag reorder and menu), a New Outpost
 * row, and the Borderlands set a little apart.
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
  const now = useMinuteNow();
  const borderlandsQuest = useStartQuest(client, null, onOpenQuest);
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
  const borderlandsQuests = inOutpostOf(missions, null, "Quest");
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
      {quests.map((mission, index) => (
        <OutpostQuestRow
          activeMissionId={activeMissionId}
          activeThreadId={activeThreadId}
          client={client}
          isLast={index === quests.length - 1}
          isOpen={folds.openQuests.includes(mission.id)}
          key={mission.id}
          mission={mission}
          now={now}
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
        const quests = inOutpostOf(missions, outpost.id, "Quest");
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
            <OutpostHeadingRow
              client={client}
              dot={dot}
              isMenuOpen={menuOutpostId === outpost.id}
              isOpen={isOpen}
              isPinned={isPinned}
              isSelected={isSelected}
              isShown={isOutpostOnShow(outpost.id, activeChannelId, activeMissionId, missions)}
              moveDownIds={moveDownIds}
              moveUpIds={moveUpIds}
              onCloseMenu={() => setMenuOutpostId(null)}
              onOpenOutpost={onOpenOutpost}
              onOpenQuest={onOpenQuest}
              onPinOutpost={onPinOutpost}
              onReorderOutposts={onReorderOutposts}
              onToggleMenu={() => setMenuOutpostId((current) => (current === outpost.id ? null : outpost.id))}
              onToggleOpen={() => updateFolds({ ...folds, openOutposts: toggledIdOf(folds.openOutposts, outpost.id) })}
              outpost={outpost}
            />
            {isOpen && quests.length > 0 && renderQuestList(quests)}
          </DropTarget>
        );
      })}

      <Pressable
        accessibilityLabel="New Outpost"
        accessibilityRole="button"
        onPress={onNewOutpost}
        style={(state) => [
          local.newRow,
          handCursor,
          isHovered(state) && { backgroundColor: rowTintsOf(colors).hovered },
        ]}
      >
        <Text style={local.newText}>+ New Outpost</Text>
      </Pressable>

      <View style={local.gap} />

      <DropTarget onDropQuest={(missionId) => dropQuestOn(missionId, { ...noOutpostDestination, name: "Borderlands" })}>
        <ContextMenuArea
          accessibilityLabel="Borderlands context menu"
          actions={[
            { label: "Open", onPress: onOpenBorderlands },
            { label: "New quest here", onPress: () => void borderlandsQuest.start() },
          ]}
        >
          <TreeRow
            density="heading"
            fold={{
              isOpen: folds.isBorderlandsOpen,
              name: "Borderlands",
              onToggle: () => updateFolds({ ...folds, isBorderlandsOpen: !folds.isBorderlandsOpen }),
            }}
            isSelected={activeChannelId === null && activeMissionId === null}
            label="Borderlands"
            mark={borderlandsDot === null ? null : <StateIndicator state={borderlandsDot} />}
            onPress={onOpenBorderlands}
            title="Borderlands"
          />
        </ContextMenuArea>
        <StartFailure quest={borderlandsQuest} />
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
