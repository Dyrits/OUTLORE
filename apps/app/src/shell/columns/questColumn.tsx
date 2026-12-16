import { MissionId, type ThreadId, type WorkspaceId } from "@outlore/contracts";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { paneGutter } from "../../conversation/paneTabs";
import { PaneThread } from "../../conversation/paneThread";
import type { QuestTabMemory } from "../../conversation/questTabMemory";
import { NewReplyCard } from "../../conversation/replyCard";
import { messageOf, type ServiceClient } from "../../foundation/client";
import { archivedMissions, listedMissions } from "../../foundation/queries";
import { useStyles } from "../../foundation/styles";
import { makeThemedStyles, useTheme } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { useChannelListing } from "../../realms";
import { ClosePaneButton, ExpandPaneButton, FoldPaneButton, ShrinkPaneButton } from "../../ui/questHeaderButtons";
import { NewQuestIcon } from "../../ui/questIcons";
import { PanelList } from "../panelList";
import { useStatusChoices } from "../panelList/statusChoices";
import { useStartQuest } from "../useStartQuest";
import { backIdOf, columnFocusIdsOf, expandIdOf, type FocusRequest, focusPlaceOf, shrinkIdOf } from "./columnFocus";
import { isQuestGone, questRowsOf } from "./questColumnRows";
import { useColumnFocusTarget } from "./useColumnFocus";

/** What the quest column is given: the Outpost it lists, the quest opened in it, and what its buttons do. */
export type QuestColumnProps = {
  readonly client: ServiceClient;
  /** The request to take the focus, as its host hands it over after a gesture; none while no gesture asks it. */
  readonly focus?: FocusRequest | null | undefined;
  /** The Outpost whose quests the column lists; null for the Borderlands. */
  readonly outpostId: WorkspaceId | null;
  /** The quest opened in the column, or null for the list. */
  readonly questId: MissionId | null;
  readonly onOpenQuest: (id: MissionId) => void;
  /** Returns to the list from an open quest. */
  readonly onBack: () => void;
  readonly onClose: () => void;
  /** Folds the column toward its notch; none while the host offers no fold. */
  readonly onFold?: (() => void) | undefined;
  /** Expands the column to fill the room of the columns; none while the host offers no expand. */
  readonly onExpand?: (() => void) | undefined;
  /** Ends the Expand while the column has all the room; none while the column is not expanded. */
  readonly onShrink?: (() => void) | undefined;
  /** Opens another thread of the open quest. */
  readonly onOpenThread: (threadId: ThreadId) => void;
  /** Opens another quest from the open quest's details. */
  readonly onOpenMission: (id: MissionId) => void;
  /** Given to the open quest's pane: the tab it opens on is the one the last quest showed. */
  readonly tabMemory: QuestTabMemory;
};

/**
 * The quest column: the Outpost's quests as a panel list headed by New quest, or one quest opened in place with a back
 * arrow, its own tabs and Restore while it is archived (realm-workspaces, task 04). Built but not mounted: the host
 * hands it Expand, Fold, Shrink and Close, and decides which of them show. When the host asks, the focus starts at the
 * column's back arrow or in its list (task 63).
 */
export function QuestColumn({
  client,
  focus = null,
  onClose,
  onExpand,
  onFold,
  onShrink,
  onBack,
  onOpenMission,
  onOpenQuest,
  onOpenThread,
  outpostId,
  questId,
  tabMemory,
}: QuestColumnProps) {
  const styles = useStyles();
  // The same choices the list keeps on this device, read here as well: they say whether Archived rows are wanted.
  const choices = useStatusChoices("quests");
  const listing = useChannelListing(client, listedMissions, outpostId);
  // The archived quests are read only while the list shows their status, scoped to the active Realm.
  const { data: archivedListing } = useChannelListing(
    client,
    choices.shown.includes("Archived") ? archivedMissions : null,
    outpostId,
  );
  const { failure: startFailure, isStarting, start } = useStartQuest(client, outpostId, onOpenQuest);
  // The open quest's own read resolves its top thread, and says when the quest is archived or gone.
  const {
    data: openDetail,
    error: openError,
    errorKind: openErrorKind,
    refresh: refreshOpenQuest,
  } = useServiceQuery(client, questId === null ? null : { _tag: "ReadMission", missionId: questId, threadId: null });
  const detail = openDetail !== null && openDetail.mission.id === questId ? openDetail : null;
  const listed = questId === null ? null : (listing.data?.missions.find((mission) => mission.id === questId) ?? null);
  const topThreadId = detail?.thread.id ?? listed?.topThreadId ?? null;
  const isArchived = detail?.mission.state === "Archived";
  // Track restore pending state and errors separately per quest so switching quests never drops or leaks in-flight state.
  const [restoreByQuest, setRestoreByQuest] = useState<
    Readonly<Record<string, { readonly failure: string | null; readonly isRestoring: boolean }>>
  >({});
  const currentRestore = questId !== null && Object.hasOwn(restoreByQuest, questId) ? restoreByQuest[questId] : null;
  const isRestoring = currentRestore?.isRestoring ?? false;
  const restoreFailure = currentRestore?.failure ?? null;
  const restore = () => {
    if (questId === null) return;
    const restoringId = questId;
    setRestoreByQuest((previous) => ({ ...previous, [restoringId]: { failure: null, isRestoring: true } }));
    client.request({ _tag: "ReopenMission", missionId: restoringId }).then(
      () => setRestoreByQuest((previous) => ({ ...previous, [restoringId]: { failure: null, isRestoring: false } })),
      (reason) =>
        setRestoreByQuest((previous) => ({
          ...previous,
          [restoringId]: { failure: messageOf(reason), isRestoring: false },
        })),
    );
  };

  useEffect(() => {
    if (questId !== null && isQuestGone(openErrorKind)) onBack();
  }, [onBack, openErrorKind, questId]);

  // The focus the host asks for starts at the back arrow of the open quest, or in the list on its search field or the
  // row just left (task 63). Until the quest's top thread is known, the arrow drawn is replaced with the conversation's
  // own, so the column's frame takes the focus: it stays through the load.
  const place = focusPlaceOf(focus);
  const showing = questId === null ? "list" : topThreadId === null ? "empty" : "conversation";
  useColumnFocusTarget(focus, place === null ? null : columnFocusIdsOf("quest", place, showing));

  const rows = questRowsOf(listing.data?.missions ?? [], archivedListing?.missions ?? [], outpostId);
  const buttons = <ColumnButtons onClose={onClose} onExpand={onExpand} onFold={onFold} onShrink={onShrink} />;

  // The quest's own read answers after the previous one; keep Back, Close, and any read error accessible while waiting.
  if (questId !== null) {
    if (topThreadId === null) {
      return (
        <View style={local.column}>
          <View style={local.head}>
            <BackButton label="Back to the quest list" onPress={onBack} />
            {buttons}
          </View>
          {openError !== null && (
            <View style={local.archived}>
              <Text accessibilityRole="alert" style={styles.error}>
                {openError}
              </Text>
              <Pressable accessibilityRole="button" onPress={refreshOpenQuest}>
                <Text style={styles.link}>Retry</Text>
              </Pressable>
            </View>
          )}
        </View>
      );
    }
    return (
      <View style={local.column}>
        {isArchived && (
          <View style={local.archived}>
            <Text style={styles.muted}>This quest is archived.</Text>
            <Pressable accessibilityRole="button" disabled={isRestoring} onPress={restore}>
              <Text style={styles.link}>Restore</Text>
            </Pressable>
          </View>
        )}
        {restoreFailure !== null && (
          <Text accessibilityRole="alert" style={[styles.error, local.archived]}>
            {restoreFailure}
          </Text>
        )}
        <PaneThread
          chrome={buttons}
          client={client}
          isErrandsTabShown={false}
          key={outpostId ?? "borderlands"}
          leading={<BackButton label="Back to the quest list" onPress={onBack} />}
          missionId={questId}
          onOpenMission={onOpenMission}
          onOpenThread={onOpenThread}
          tabMemory={tabMemory}
          threadId={topThreadId}
        />
      </View>
    );
  }
  return (
    <View style={local.column}>
      <PanelList
        emptyText="No quest here yet."
        header={
          <View>
            <View style={local.head}>
              <View style={local.grow}>
                <NewReplyCard
                  Icon={NewQuestIcon}
                  isDisabled={isStarting}
                  label="New quest"
                  onPress={() => void start()}
                />
              </View>
              {buttons}
            </View>
            {startFailure !== null && (
              <Text accessibilityRole="alert" style={styles.error}>
                {startFailure}
              </Text>
            )}
            {listing.error !== null && <Text style={styles.error}>{listing.error}</Text>}
          </View>
        }
        listName="quests"
        onOpen={(id) => onOpenQuest(MissionId.make(id))}
        rows={rows}
        selectedId={questId}
      />
    </View>
  );
}

/** The column's own buttons: Shrink in place of Expand and Fold while it has all the room, then Close, whatever the column shows. */
function ColumnButtons({
  onClose,
  onExpand,
  onFold,
  onShrink,
}: {
  onClose: () => void;
  onExpand?: (() => void) | undefined;
  onFold?: (() => void) | undefined;
  onShrink?: (() => void) | undefined;
}) {
  return (
    <View style={local.buttons}>
      {onShrink !== undefined ? (
        <ShrinkPaneButton label="Shrink the quest" nativeID={shrinkIdOf("quest")} onPress={onShrink} />
      ) : (
        <>
          {onExpand !== undefined && (
            <ExpandPaneButton label="Expand the quest" nativeID={expandIdOf("quest")} onPress={onExpand} />
          )}
          {onFold !== undefined && <FoldPaneButton label="Fold the quest" onPress={onFold} />}
        </>
      )}
      <ClosePaneButton label="Close the quest panel" onPress={onClose} />
    </View>
  );
}

/** The back arrow at the head of an open quest's title, which returns to the list. */
function BackButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const themed = useBackStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      hitSlop={6}
      nativeID={backIdOf("quest")}
      onPress={onPress}
      style={({ pressed }) => [themed.control, pressed && themed.controlPressed]}
    >
      <Svg
        fill="none"
        height={20}
        stroke={colors.textSecondary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        viewBox="0 0 24 24"
        width={20}
      >
        <Path d="M15 6l-6 6 6 6" />
      </Svg>
    </Pressable>
  );
}

const local = StyleSheet.create({
  archived: { alignItems: "center", flexDirection: "row", gap: 8, paddingHorizontal: paneGutter, paddingTop: 12 },
  buttons: { alignItems: "center", flexDirection: "row", gap: 4 },
  column: { flex: 1 },
  grow: { flex: 1 },
  head: { alignItems: "center", flexDirection: "row", gap: 8, paddingBottom: 8 },
});

const useBackStyles = makeThemedStyles((colors, { radii }) => ({
  control: { alignItems: "center", borderRadius: radii.sm, height: 28, justifyContent: "center", width: 28 },
  controlPressed: { backgroundColor: colors.controlHover },
}));
