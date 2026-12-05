import { type MissionId, type ThreadId, WorkspaceId } from "@outlore/contracts";
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import type { QuestTabMemory } from "../../conversation/questTabMemory";
import { OpenPanes } from "../../conversation/replyLine";
import { useShownThreadsRead } from "../../conversation/useShownThreadsRead";
import type { ServiceClient } from "../../foundation/client";
import { useIslandFrame } from "../../foundation/islands";
import { useSidebarPreference } from "../../foundation/sidebarPreference";
import { makeThemedStyles } from "../../foundation/theme";
import { ColumnPanelButton, ExpandPaneButton, FoldPaneButton, ShrinkPaneButton } from "../../ui/questHeaderButtons";
import { ChannelPane, type ChannelTabMemory, QuestStartFailure } from "../channelPane";
import type { ChannelRequest } from "../location";
import { QuestsMark } from "../notchMarks";
import { PaneButton } from "../paneStrip";
import { clampRailWidth, readHidden, readRailWidth } from "../railStorage";
import { noDragRegion } from "../topBar";
import { useQuestPanes } from "../useQuestPanes";
import {
  errandNeedsOwnerOf,
  isSidebarDockedOf,
  missionNeedsOwnerOf,
  mountedColumnsOf,
  shownThreadIdsOf,
} from "./columnHostRules";
import { columnNotchesOf } from "./columnNotches";
import { type ColumnKind, columnPlanOf, minColumnWidth, type PlannedColumn } from "./columnPlan";
import { ColumnResizer } from "./columnResizer";
import {
  type ColumnShares,
  columnSharesOf,
  readColumnShares,
  rememberColumnShares,
  resizedShares,
} from "./columnShares";
import { ColumnSlot } from "./columnSlot";
import {
  type ColumnState,
  closedColumn,
  expandedColumn,
  foldedColumn,
  initialColumnState,
  revealedColumn,
  toggledColumn,
  unexpandedColumns,
} from "./columnState";
import { ErrandColumn } from "./errandColumn";
import { publishErrandPanelButton } from "./errandPanelButton";
import { QuestColumn } from "./questColumn";
import { useColumnMemory } from "./useColumnMemory";

/** How far from the window's right edge the Equal widths button sits in the Islands layout: past the Workshop button. */
const topBarEndReach = 42;

/** What the window asks of the column host. */
export type ColumnHostProps = {
  /** What the window last asked of the channel's place: an Outpost pressed, or something pointing at the channel. */
  readonly channelRequest?: ChannelRequest | null | undefined;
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
 * The three columns of the wide window (realm-workspaces, tasks 06, 07, 62 and 08): the Outpost's channel, the quest panel
 * and the errand panel side by side, drawn as Islands cards or Flat panes at the widths of the column plan. Each
 * Outpost keeps what was open in it on this device and reopens as it was left; the channel has the quest panel's own
 * button, and the top bar the errand panel's. While two or more columns show, each column's head folds and expands
 * it, the edges between them drag (the widths kept for the device, with Equal widths to forget them), and the notches
 * of the plan stand on the columns' edges, bringing an away column back or opening a panel on its list; the column
 * that has all the room offers Shrink in place of Expand and Fold. A column that was shown and is away stays mounted,
 * keeping its tab, scroll and draft; only the conversations of shown columns are read. The columns mount nowhere but
 * behind the development switch, until task 09.
 */
export const ColumnHost = memo(function ColumnHost({
  channelRequest = null,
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
  const islands = useIslandFrame();
  const { width: windowWidth } = useWindowDimensions();
  const { mode } = useSidebarPreference();
  // The widths the owner dragged the edges to, one list for the device (task 08): a drag sets them, Equal widths forgets them.
  const [shares, setShares] = useState<ColumnShares>(() => readColumnShares());
  const quest = useQuestPanes({ client, listedChannel, missionId, onOpenMission, openThread });
  const { channel, detail, topThreadId } = quest;
  const [columns, setColumns] = useState<ColumnState>(initialColumnState);
  // The back arrow of an open quest returns the quest column to its list; the next quest to open shows in place again.
  const [isQuestListShown, setQuestListShown] = useState(false);
  // What each Outpost keeps, and how the window's openings reach the columns (task 07).
  useColumnMemory({
    channelRequest,
    columns,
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

  const plan = useMemo(
    () =>
      columnPlanOf({
        expanded: columns.expanded,
        foldedColumns: columns.foldedColumns,
        isErrandPanelOpen: columns.isErrandPanelOpen,
        islandGap: islands?.gap ?? 0,
        isQuestPanelShown: columns.isQuestPanelShown,
        isSidebarShownDocked: isSidebarDockedOf({ isRailHidden: readHidden(), mode }),
        lastPanel: columns.lastPanel,
        sidebarWidth: clampRailWidth(readRailWidth(), windowWidth),
        weights: shares,
        windowWidth,
      }),
    [columns, islands, mode, shares, windowWidth],
  );
  // A column that was shown and is away stays mounted, so it keeps its tab, scroll and draft for the way back.
  const shownBefore = useRef<Set<ColumnKind>>(new Set());
  useLayoutEffect(() => {
    for (const column of plan.columns) shownBefore.current.add(column.kind);
  }, [plan.columns]);
  const mounted = mountedColumnsOf(columns, plan, shownBefore.current);

  // The buttons of the panels, which read the plan: Hide while their column shows, Show otherwise.
  const shownKinds = plan.columns.map((column) => column.kind);
  const isErrandShown = shownKinds.includes("errand");
  const isQuestShown = shownKinds.includes("quest");
  // The open quest's errands, by the state they show: the errand button's dot and the Errands notch's own.
  const errands = useMemo(
    () =>
      quest.threads
        .filter((thread) => thread.parentId !== null)
        .map(({ isArchived, shownState }) => ({ isArchived, state: shownState })),
    [quest.threads],
  );
  const isErrandUrgent = errandNeedsOwnerOf(errands);
  const isQuestUrgent = quest.mission !== null && missionNeedsOwnerOf(quest.mission.state);
  const toggleErrandPanel = useCallback(() => {
    setColumns((state) => toggledColumn(state, "errand", isErrandShown));
  }, [isErrandShown]);
  const toggleQuestPanel = useCallback(() => {
    setColumns((state) => toggledColumn(state, "quest", isQuestShown));
  }, [isQuestShown]);
  // The top bar's errand button stands beside the columns, so the host publishes it for the bar to draw.
  useLayoutEffect(() => {
    publishErrandPanelButton({ isShown: isErrandShown, needsOwner: isErrandUrgent, onToggle: toggleErrandPanel });
    return () => publishErrandPanelButton(null);
  }, [isErrandShown, isErrandUrgent, toggleErrandPanel]);

  const shownQuestId = isQuestListShown ? null : missionId;
  // Fold and bring back, which the Fold buttons and the notches of the columns do (specification, Fold and notches).
  const foldColumn = useCallback((kind: ColumnKind) => setColumns((state) => foldedColumn(state, kind)), []);
  const onReveal = useCallback((kind: ColumnKind) => setColumns((state) => revealedColumn(state, kind)), []);
  // While two or more columns show, each head has a Fold and an Expand; a column shown alone has neither (task 08).
  const isFoldShown = plan.columns.length > 1;
  const onFoldQuest = isFoldShown ? () => foldColumn("quest") : undefined;
  const onFoldErrand = isFoldShown ? () => foldColumn("errand") : undefined;
  // Expand gives one column all the room; Shrink, a notch, a Show button or an opening ends it, which the columns'
  // state settles. The expanded column shows alone, so it has neither Expand nor Fold, only Shrink.
  const expandColumn = useCallback((kind: ColumnKind) => setColumns((state) => expandedColumn(state, kind)), []);
  const shrinkColumns = useCallback(() => setColumns((state) => unexpandedColumns(state)), []);
  const onExpandQuest = isFoldShown ? () => expandColumn("quest") : undefined;
  const onExpandErrand = isFoldShown ? () => expandColumn("errand") : undefined;
  const onShrinkQuest = columns.expanded === "quest" ? shrinkColumns : undefined;
  const onShrinkErrand = columns.expanded === "errand" ? shrinkColumns : undefined;
  // A drag starts from the widths the columns then have and moves room between two neighbours; the widths it ends
  // with are kept for the device, and only the columns it showed (task 08). Equal widths forgets them; folds keep them.
  const dragStart = useRef<ColumnShares>({});
  const lastDrag = useRef<ColumnShares>({});
  const startDrag = useCallback((columnsAtStart: ReadonlyArray<PlannedColumn>) => {
    const widths = columnSharesOf(columnsAtStart);
    dragStart.current = widths;
    lastDrag.current = widths;
  }, []);
  const dragEdge = useCallback((left: ColumnKind, right: ColumnKind, dx: number) => {
    const next = resizedShares({ dx, leastWidth: minColumnWidth, left, right, widths: dragStart.current });
    lastDrag.current = next;
    setShares(next);
  }, []);
  const endDrag = useCallback(() => rememberColumnShares(lastDrag.current), []);
  const equalizeWidths = useCallback(() => {
    setShares({});
    rememberColumnShares({});
  }, []);
  // The list notches bring their panel back on its list: the quest panel's list, and the errand panel's with no errand.
  const onQuestList = useCallback(() => {
    setColumns((state) => revealedColumn(state, "quest"));
    setQuestListShown(true);
  }, []);
  const onErrandList = useCallback(() => {
    setColumns((state) => revealedColumn(state, "errand"));
    onOpenThread(null);
  }, [onOpenThread]);
  // The quest the quest column holds, or null while it shows its list: a folded quest column's notch names it.
  const columnQuest = useMemo(() => {
    if (shownQuestId === null) return null;
    const summary = quest.mission ?? quest.detail?.mission ?? null;
    return summary === null ? null : { isRitual: summary.ritual !== null, state: summary.state, title: summary.title };
  }, [quest.detail, quest.mission, shownQuestId]);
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
    quests: quest.missions.map(({ state }) => ({ state })),
    shown: shownKinds,
  });
  // The channel's head: Shrink while it has all the room, Expand before Fold while another column shows, and the
  // quest panel's own button beside them.
  const isChannelExpanded = columns.expanded === "channel";
  const channelChrome = useMemo(
    () => (
      <>
        {isChannelExpanded ? (
          <ShrinkPaneButton label="Shrink the channel" onPress={shrinkColumns} />
        ) : (
          <>
            {isFoldShown && <ExpandPaneButton label="Expand the channel" onPress={() => expandColumn("channel")} />}
            {isFoldShown && <FoldPaneButton label="Fold the channel" onPress={() => foldColumn("channel")} />}
          </>
        )}
        <ColumnPanelButton
          isShown={isQuestShown}
          label={isQuestShown ? "Hide quests" : "Show quests"}
          needsOwner={!isQuestShown && (isErrandUrgent || isQuestUrgent)}
          onPress={toggleQuestPanel}
        >
          <QuestsMark />
        </ColumnPanelButton>
      </>
    ),
    [
      expandColumn,
      foldColumn,
      isChannelExpanded,
      isErrandUrgent,
      isFoldShown,
      isQuestShown,
      isQuestUrgent,
      shrinkColumns,
      toggleQuestPanel,
    ],
  );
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
        // Keyed by the Outpost alone, so opening or switching quests and errands never remounts the channel. Its own
        // button shows and hides the quest panel, with the dot of what needs the owner while the quest column is away;
        // a quest its New quest notch starts reports a failure here.
        <>
          <ChannelPane
            channel={channel}
            chrome={channelChrome}
            client={client}
            key={channel.id ?? "borderlands"}
            listRequest={questsRequest ?? undefined}
            onOpenMission={openQuest}
            onOpenThread={onOpenErrand}
            openMission={missionId ?? undefined}
            tabMemory={tabMemory}
          />
          <QuestStartFailure failure={quest.startFailure} />
        </>
      ),
      errand: (
        <ErrandColumn
          client={client}
          missionId={missionId}
          onBack={() => onOpenThread(null)}
          onClose={() => setColumns((state) => closedColumn(state, "errand"))}
          onExpand={onExpandErrand}
          onFold={onFoldErrand}
          onOpenMission={openQuest}
          onOpenThread={onOpenThread}
          onShrink={onShrinkErrand}
          threadId={openThread}
        />
      ),
      quest: (
        <QuestColumn
          client={client}
          onBack={() => setQuestListShown(true)}
          onClose={() => setColumns((state) => closedColumn(state, "quest"))}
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
  const toolbar = useToolbarStyles();
  // A resizer on the edge between each two neighbouring shown columns, drawn on the row above the columns; the strip
  // sits at the middle of the gap the row lays between the two, whose widths and gaps place it exactly.
  let edge = 0;
  const resizers = plan.columns.flatMap((column, index) => {
    edge += column.width;
    const next = plan.columns[index + 1];
    if (next === undefined) return [];
    const center = edge + plan.gap * index + plan.gap / 2;
    return [
      <ColumnResizer
        key={`resize:${column.kind}`}
        label="Resize the columns"
        left={center}
        onDrag={(dx) => dragEdge(column.kind, next.kind, dx)}
        onEnd={endDrag}
        onStart={() => startDrag(plan.columns)}
      />,
    ];
  });
  return (
    <OpenPanes.Provider value={shownThreadIds}>
      {isFoldShown && (
        <View
          style={
            islands === null
              ? [toolbar.toolbar, toolbar.toolbarFlat]
              : // Over the top bar's empty middle, beside the Workshop button, so the islands all start at one height.
                [toolbar.toolbarIslands, { right: topBarEndReach - plan.gap }, noDragRegion]
          }
        >
          <PaneButton glyph="↔" label="Equal widths" onPress={equalizeWidths} />
        </View>
      )}
      <View style={[local.stage, { gap: plan.gap }]}>
        {mounted.map((kind) => (
          <ColumnSlot
            gap={plan.gap}
            isLastShown={kind === lastKind}
            islands={islands}
            key={kind}
            notches={notchesAt(kind)}
            planned={plan.columns.find((column) => column.kind === kind)}
          >
            {contentOf(kind)}
          </ColumnSlot>
        ))}
        {resizers}
      </View>
    </OpenPanes.Provider>
  );
});

const local = StyleSheet.create({
  stage: { flex: 1, flexDirection: "row" },
});

const useToolbarStyles = makeThemedStyles((colors) => ({
  toolbar: { alignItems: "flex-end", paddingHorizontal: 8 },
  toolbarFlat: { backgroundColor: colors.page, borderBottomWidth: 1, borderColor: colors.edge },
  toolbarIslands: { position: "absolute", top: -33, zIndex: 5 },
}));
