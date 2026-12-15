import { WorkspaceId } from "@outlore/contracts";
import { memo, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { OpenPanes } from "../../conversation/replyLine";
import { ComposerRevealProvider } from "../../conversation/useComments";
import { useShownThreadsRead } from "../../conversation/useShownThreadsRead";
import { useIslandFrame } from "../../foundation/islands";
import { ChannelPane, QuestStartFailure } from "../channelPane";
import { ColumnResizers, EqualWidthsBar } from "./columnEdges";
import { notchIdsOf } from "./columnFocus";
import type { ColumnHostProps } from "./columnHostProps";
import { shownThreadIdsOf } from "./columnHostRules";
import { columnNotchesOf } from "./columnNotches";
import type { ColumnKind } from "./columnPlan";
import { ColumnSlot } from "./columnSlot";
import { type ColumnState, initialColumnState } from "./columnState";
import { ErrandColumn } from "./errandColumn";
import { usePublishedErrandPanelButton } from "./errandPanelButton";
import { QuestColumn } from "./questColumn";
import { questStatesOf } from "./questColumnRows";
import { useChannelChrome } from "./useChannelChrome";
import { useColumnGestures } from "./useColumnGestures";
import { useColumnMemory } from "./useColumnMemory";
import { useColumnPlan } from "./useColumnPlan";
import { useColumnShares } from "./useColumnShares";
import { useOpenQuestFacts } from "./useOpenQuestFacts";
import { useQuestComposerReveal } from "./useQuestComposerReveal";
import { useQuestPanes } from "./useQuestPanes";

/**
 * The three columns of the wide window (realm-workspaces, tasks 06 to 09, 62 and 63): the Outpost's channel, the quest
 * panel and the errand panel side by side, drawn as Islands cards or Flat panes at the widths of the column plan. Each
 * Outpost keeps what was open in it on this device. While two or more columns show, each head folds and expands its
 * column, the edges between them drag, and the notches of the plan stand on the columns' edges; the column that has all
 * the room offers Shrink, and Escape ends the Expand. A column that was shown and is away stays mounted, keeping its tab,
 * scroll and draft; only the conversations of shown columns are read. The plan, the widths, the gestures and the memory
 * each have a hook of their own; this host assembles them.
 */
export const ColumnHost = memo(function ColumnHost({
  channelRequest = null,
  client,
  errandOpenCount = 0,
  errandsRequest = null,
  isParked = false,
  listedChannel,
  missionId,
  onOpenErrand,
  onOpenMission,
  onOpenThread,
  openCount = 0,
  openThread,
  questTabMemory,
  questsRequest = null,
  tabMemory,
}: ColumnHostProps) {
  const islands = useIslandFrame();
  const { dragEdge, endDrag, equalizeWidths, shares, startDrag } = useColumnShares();
  const [columns, setColumns] = useState<ColumnState>(initialColumnState);
  // The back arrow of an open quest returns the quest column to its list; the next quest to open shows in place again.
  const [isQuestListShown, setQuestListShown] = useState(false);

  const { mounted, plan } = useColumnPlan({ columns, shares });
  // The buttons of the panels, which read the plan: Hide while their column shows, Show otherwise. While two or more
  // columns show, each head has a Fold and an Expand; a column shown alone has neither (task 08).
  const shownKinds = plan.columns.map((column) => column.kind);
  const isErrandShown = shownKinds.includes("errand");
  const isQuestShown = shownKinds.includes("quest");
  const isFoldShown = plan.columns.length > 1;

  // The columns' gestures (tasks 62, 08 and 63), each asking where the focus goes; Escape ends an Expand among them.
  const {
    backFromErrand,
    backFromQuest,
    closeErrand,
    closeQuest,
    expandColumn,
    foldColumn,
    focusFor,
    onErrandList,
    onExpandErrand,
    onExpandQuest,
    onFoldErrand,
    onFoldQuest,
    onQuestList,
    onReveal,
    onShrinkErrand,
    onShrinkQuest,
    openErrand,
    openQuest,
    shrinkColumns,
    toggleErrandPanel,
    toggleQuestPanel,
  } = useColumnGestures({
    columns,
    isErrandShown,
    isFoldShown,
    isParked,
    isQuestShown,
    missionId,
    notchIds: () => notchIdsOf(notchesAt, shownKinds),
    onOpenMission,
    onOpenThread,
    openThread,
    setColumns,
    setQuestListShown,
    shown: shownKinds,
  });
  const quest = useQuestPanes({ client, listedChannel, missionId, onOpenMission: openQuest });
  const { channel, detail, topThreadId } = quest;
  // What each Outpost keeps, and how the window's openings reach the columns (task 07).
  useColumnMemory({
    channelRequest,
    columns,
    errandOpenCount,
    errandsRequest,
    missionId,
    onOpenMission,
    onOpenThread,
    openCount,
    openThread,
    quest,
    questTabMemory,
    setColumns,
    setQuestListShown,
    tabMemory,
  });

  const shownQuestId = isQuestListShown ? null : missionId;
  const { columnQuest, errands, isErrandUrgent, isQuestUrgent } = useOpenQuestFacts(quest, shownQuestId);
  // The top bar's errand and Equal widths buttons stand beside the columns; hidden while the host is parked.
  usePublishedErrandPanelButton({
    isParked,
    isShown: isErrandShown,
    needsOwner: isErrandUrgent,
    onEqualizeWidths: isFoldShown && islands !== null ? equalizeWidths : void 0,
    onToggle: toggleErrandPanel,
  });
  const questThreadId = shownQuestId === null ? null : topThreadId;
  const revealComposer = useQuestComposerReveal({ isQuestShown, questThreadId, setColumns });

  // The notches come only from the plan (task 61's rules): the host adds none of its own.
  const notchesAt = columnNotchesOf({
    away: plan.away,
    errands,
    gap: plan.gap,
    onErrandList,
    onNewQuest: () => void quest.startQuest(),
    onQuestList,
    onReveal,
    outpost: channel,
    quest: columnQuest,
    quests: questStatesOf(quest.missions, channel.id),
    shown: shownKinds,
  });
  const channelChrome = useChannelChrome({
    expandColumn,
    foldColumn,
    isChannelExpanded: columns.expanded === "channel",
    isErrandUrgent,
    isFoldShown,
    isLastShown: shownKinds.at(-1) === "channel",
    isQuestShown,
    isQuestUrgent,
    shrinkColumns,
    toggleQuestPanel,
  });
  const shownThreadIds = useMemo(
    () =>
      new Set(
        shownThreadIdsOf(
          plan.columns.map((column) => column.kind),
          { errandThreadId: openThread, questThreadId },
        ),
      ),
    [openThread, plan.columns, questThreadId],
  );
  // Only conversations in shown columns are read (CHG-0569); a parked host is out of sight and marks nothing.
  useShownThreadsRead(client, shownThreadIds, !isParked, detail);

  const outpostId = channel.id === null ? null : WorkspaceId.make(channel.id);
  const contentOf = (kind: ColumnKind) =>
    ({
      channel: (
        // Keyed by the Outpost alone, so opening or switching quests and errands never remounts the channel. Its own
        // button shows and hides the quest panel, with the dot of what needs the owner while the quest column is away;
        // a quest its New quest notch starts reports a failure here.
        <>
          <ChannelPane
            channel={channel}
            chrome={channelChrome}
            client={client}
            key={channel.id ?? "borderlands"}
            listRequest={questsRequest ?? void 0}
            onOpenMission={openQuest}
            onOpenThread={onOpenErrand}
            openMission={missionId ?? void 0}
            tabMemory={tabMemory}
          />
          <QuestStartFailure failure={quest.startFailure} />
        </>
      ),
      errand: (
        <ErrandColumn
          client={client}
          focus={focusFor("errand")}
          missionId={missionId}
          onBack={backFromErrand}
          onClose={closeErrand}
          onExpand={onExpandErrand}
          onFold={onFoldErrand}
          onOpenMission={openQuest}
          onOpenThread={openErrand}
          onShrink={onShrinkErrand}
          threadId={openThread}
        />
      ),
      quest: (
        <QuestColumn
          client={client}
          focus={focusFor("quest")}
          onBack={backFromQuest}
          onClose={closeQuest}
          onExpand={onExpandQuest}
          onFold={onFoldQuest}
          onOpenMission={openQuest}
          onOpenQuest={openQuest}
          onOpenThread={onOpenThread}
          onShrink={onShrinkQuest}
          outpostId={outpostId}
          questId={shownQuestId}
          tabMemory={questTabMemory}
        />
      ),
    })[kind];
  const lastKind = shownKinds[shownKinds.length - 1];
  return (
    <OpenPanes.Provider value={shownThreadIds}>
      <ComposerRevealProvider value={revealComposer}>
        {isFoldShown && islands === null && <EqualWidthsBar onPress={equalizeWidths} />}
        <View style={[local.stage, { gap: plan.gap }]}>
          {mounted.map((kind) => (
            <ColumnSlot
              gap={plan.gap}
              isLastShown={kind === lastKind}
              islands={islands}
              key={kind}
              kind={kind}
              notches={notchesAt(kind)}
              planned={plan.columns.find((column) => column.kind === kind)}
            >
              {contentOf(kind)}
            </ColumnSlot>
          ))}
          <ColumnResizers onDrag={dragEdge} onEnd={endDrag} onStart={() => startDrag(plan.columns)} plan={plan} />
        </View>
      </ComposerRevealProvider>
    </OpenPanes.Provider>
  );
});

const local = StyleSheet.create({
  stage: { flex: 1, flexDirection: "row" },
});
