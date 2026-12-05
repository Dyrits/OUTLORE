import { type MissionId, type ThreadId, WorkspaceId } from "@outlore/contracts";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import type { QuestTabMemory } from "../../conversation/questTabMemory";
import { OpenPanes } from "../../conversation/replyLine";
import { useShownThreadsRead } from "../../conversation/useShownThreadsRead";
import type { ServiceClient } from "../../foundation/client";
import { useIslandFrame } from "../../foundation/islands";
import { useSidebarPreference } from "../../foundation/sidebarPreference";
import { makeThemedStyles } from "../../foundation/theme";
import { ChannelPane, type ChannelTabMemory } from "../channelPane";
import { clampRailWidth, readHidden, readRailWidth } from "../railStorage";
import { useQuestPanes } from "../useQuestPanes";
import {
  isSidebarInFrameOf,
  mountedColumnsOf,
  openingChangeOf,
  revealedColumnsOf,
  shownThreadIdsOf,
} from "./columnHostRules";
import { type ColumnKind, columnPlanOf } from "./columnPlan";
import { type ColumnState, closedColumn, initialColumnState, revealedColumn } from "./columnState";
import { ErrandColumn } from "./errandColumn";
import { QuestColumn } from "./questColumn";

/** What the window asks of the column host. */
export type ColumnHostProps = {
  readonly client: ServiceClient;
  /** A request to bring the errand panel back, from outside the columns; each new object is one. */
  readonly errandsRequest?: object | null | undefined;
  /** Whether the Workshop covers the columns: they stay mounted, out of sight, and nothing they hold is read. */
  readonly isParked?: boolean;
  /** The channel to show while no quest is open. */
  readonly listedChannel?: { readonly id: string | null; readonly name: string } | undefined;
  /** The open quest, or null for the channel and the quest list alone. */
  readonly missionId: MissionId | null;
  /** Opens a quest, from the channel or either list: the quest panel shows it, from anywhere. */
  readonly onOpenMission: (missionId: MissionId) => void;
  /** Opens an errand of another quest, from the channel's History tab: the window opens that quest and its errand. */
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  /** Names the errand the open quest has open, or none for its errand list. */
  readonly onOpenThread: (threadId: ThreadId | null) => void;
  /** Incremented each time the owner opens a quest, so the quest panel shows the quest, from anywhere. */
  readonly openCount?: number;
  /** The errand the window has open, or null. */
  readonly openThread: ThreadId | null;
  /** The quest column's last tab, so the column of the next quest to open starts on it. */
  readonly questTabMemory: QuestTabMemory;
  /** A request from the channel's own page to list its quests; each new object opens the Quests tab. */
  readonly questsRequest?: object | null | undefined;
  /** The channel column's last tab, so the column of the next channel to open starts there. */
  readonly tabMemory?: ChannelTabMemory | undefined;
};

/**
 * The three columns of the wide window (realm-workspaces, task 06): the Outpost's channel, the quest panel and the
 * errand panel side by side, drawn as Islands cards or Flat panes at the widths of the column plan. A column that was
 * shown and is away stays mounted, keeping its tab, scroll and draft; only the conversations of shown columns are read.
 * The columns mount nowhere but behind the development switch, until task 09.
 */
export const ColumnHost = memo(function ColumnHost({
  client,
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
  const local = useLocalStyles();
  const islands = useIslandFrame();
  const { width: windowWidth } = useWindowDimensions();
  const { isPinned, mode } = useSidebarPreference();
  const quest = useQuestPanes({ client, listedChannel, missionId, onOpenMission, openThread });
  const { channel, detail, topThreadId } = quest;
  const [columns, setColumns] = useState<ColumnState>(initialColumnState);
  // The back arrow of an open quest returns the quest column to its list; the next quest to open shows in place again.
  const [isQuestListShown, setQuestListShown] = useState(false);

  // What the window opened since the columns last looked, kept so an opening shows its own column.
  const watch = useRef({ errandsRequest, missionId, openCount, openThread });
  useEffect(() => {
    const previous = watch.current;
    watch.current = { errandsRequest, missionId, openCount, openThread };
    setColumns((state) => revealedColumnsOf(state, openingChangeOf(previous, { openCount, openThread })));
    setQuestListShown((shown) => (missionId === previous.missionId ? shown : false));
    if (errandsRequest !== null && errandsRequest !== previous.errandsRequest)
      setColumns((state) => revealedColumn(state, "errand"));
  }, [errandsRequest, missionId, openCount, openThread]);

  const plan = useMemo(
    () =>
      columnPlanOf({
        expanded: columns.expanded,
        foldedColumns: columns.foldedColumns,
        isErrandPanelOpen: columns.isErrandPanelOpen,
        islandGap: islands?.gap ?? 0,
        isQuestPanelShown: columns.isQuestPanelShown,
        isSidebarShownDocked: isSidebarInFrameOf({ isPinned, isRailHidden: readHidden(), mode }),
        lastPanel: columns.lastPanel,
        sidebarWidth: clampRailWidth(readRailWidth(), windowWidth),
        windowWidth,
      }),
    [columns, isPinned, islands, mode, windowWidth],
  );
  // A column that was shown and is away stays mounted, so it keeps its tab, scroll and draft for the way back.
  const shownBefore = useRef<Set<ColumnKind>>(new Set());
  useLayoutEffect(() => {
    for (const column of plan.columns) shownBefore.current.add(column.kind);
  }, [plan.columns]);
  const mounted = mountedColumnsOf(columns, plan, shownBefore.current);

  const shownQuestId = isQuestListShown ? null : missionId;
  const shownThreadIds = useMemo(
    () =>
      new Set(
        shownThreadIdsOf(
          plan.columns.map((column) => column.kind),
          {
            errandThreadId: openThread,
            questThreadId: shownQuestId === null ? null : topThreadId,
          },
        ),
      ),
    [openThread, plan.columns, shownQuestId, topThreadId],
  );
  // Only conversations in shown columns are read (CHG-0569); a parked host is out of sight and marks nothing.
  useShownThreadsRead(client, shownThreadIds, !isParked, detail);

  // Opening the quest that is already open, from its list or the channel, shows it in place again.
  const openQuest = (id: MissionId) => {
    onOpenMission(id);
    if (id === missionId) setQuestListShown(false);
  };
  const outpostId = channel.id === null ? null : WorkspaceId.make(channel.id);
  const contentOf = (kind: ColumnKind) =>
    ({
      channel: (
        // Keyed by the Outpost alone, so opening or switching quests and errands never remounts the channel.
        <ChannelPane
          channel={channel}
          chrome={null}
          client={client}
          key={channel.id ?? "borderlands"}
          listRequest={questsRequest ?? undefined}
          onOpenMission={openQuest}
          onOpenThread={onOpenErrand}
          openMission={missionId ?? undefined}
          tabMemory={tabMemory}
        />
      ),
      errand: (
        <ErrandColumn
          client={client}
          missionId={missionId}
          onBack={() => onOpenThread(null)}
          onClose={() => setColumns((state) => closedColumn(state, "errand"))}
          onOpenMission={openQuest}
          onOpenThread={onOpenThread}
          threadId={openThread}
        />
      ),
      quest: (
        <QuestColumn
          client={client}
          onBack={() => setQuestListShown(true)}
          onClose={() => setColumns((state) => closedColumn(state, "quest"))}
          onOpenMission={openQuest}
          onOpenQuest={openQuest}
          onOpenThread={onOpenThread}
          outpostId={outpostId}
          questId={shownQuestId}
          tabMemory={questTabMemory}
        />
      ),
    })[kind];
  const shownKinds = plan.columns.map((column) => column.kind);
  const lastKind = shownKinds[shownKinds.length - 1];
  return (
    <OpenPanes.Provider value={shownThreadIds}>
      <View style={[local.stage, { gap: plan.gap }]}>
        {mounted.map((kind) => {
          const planned = plan.columns.find((column) => column.kind === kind);
          return (
            <View
              key={kind}
              style={[
                local.column,
                islands === null ? local.flat : islands.island,
                planned === undefined
                  ? local.away
                  : { flexGrow: kind === lastKind ? 1 : 0, flexShrink: 1, width: planned.width },
              ]}
            >
              {contentOf(kind)}
            </View>
          );
        })}
      </View>
    </OpenPanes.Provider>
  );
});

const useLocalStyles = makeThemedStyles((colors) => ({
  away: { display: "none" },
  column: { overflow: "hidden" },
  flat: { backgroundColor: colors.page, borderColor: colors.edge, borderWidth: 1 },
  stage: { flex: 1, flexDirection: "row" },
}));
