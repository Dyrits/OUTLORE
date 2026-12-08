import { type MissionId, ThreadId } from "@outlore/contracts";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { paneGutter } from "../../conversation/paneTabs";
import { PaneThread } from "../../conversation/paneThread";
import type { ServiceClient } from "../../foundation/client";
import { useStyles } from "../../foundation/styles";
import { makeThemedStyles, useTheme } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { ClosePaneButton, ExpandPaneButton, FoldPaneButton, ShrinkPaneButton } from "../../ui/questHeaderButtons";
import { PanelList } from "../panelList";
import { backIdOf, columnFocusIdsOf, expandIdOf, type FocusRequest, focusPlaceOf, shrinkIdOf } from "./columnFocus";
import { errandRowsOf, isErrandGone } from "./errandColumnRows";
import { useColumnFocusTarget } from "./useColumnFocus";

/** What the errand column is given: the open quest, the errand opened in it, and what its buttons do. */
export type ErrandColumnProps = {
  readonly client: ServiceClient;
  /** The request to take the focus, as its host hands it over after a gesture; none while no gesture asks it. */
  readonly focus?: FocusRequest | null | undefined;
  /** The quest whose errands the column lists; null while no quest is open. */
  readonly missionId: MissionId | null;
  /** The errand opened in the column, or null for the list. */
  readonly threadId: ThreadId | null;
  readonly onOpenThread: (threadId: ThreadId) => void;
  /** Returns to the list from an open errand. */
  readonly onBack: () => void;
  readonly onClose: () => void;
  /** Folds the column toward its notch; none while the host offers no fold. */
  readonly onFold?: (() => void) | undefined;
  /** Expands the column to fill the room of the columns; none while the host offers no expand. */
  readonly onExpand?: (() => void) | undefined;
  /** Ends the Expand while the column has all the room; none while the column is not expanded. */
  readonly onShrink?: (() => void) | undefined;
  /** Opens another quest from the open errand's details. */
  readonly onOpenMission: (id: MissionId) => void;
};

/**
 * The errand column: the open quest's errands and Ritual runs as a panel list, or one errand opened in place with a
 * back arrow (realm-workspaces, task 05). No button here makes an errand: the owner asks. Built but not mounted: the
 * host hands it Expand, Fold, Shrink and Close, and decides which of them show. When the host asks, the focus starts
 * at the column's back arrow or in its list (task 63).
 */
export function ErrandColumn({
  client,
  focus = null,
  missionId,
  onClose,
  onExpand,
  onFold,
  onShrink,
  onBack,
  onOpenMission,
  onOpenThread,
  threadId,
}: ErrandColumnProps) {
  const styles = useStyles();
  // The quest's own read carries its whole thread tree, which is where the errands come from.
  const { data: questDetail } = useServiceQuery(
    client,
    missionId === null ? null : { _tag: "ReadMission", missionId, threadId: null },
  );
  const quest = questDetail !== null && questDetail.mission.id === missionId ? questDetail : null;
  // The open errand's read is the pane's own; the column shares it to learn when the errand is gone.
  const { errorKind: openErrorKind } = useServiceQuery(
    client,
    missionId === null || threadId === null ? null : { _tag: "ReadMission", missionId, threadId },
  );

  useEffect(() => {
    if (threadId !== null && isErrandGone(openErrorKind)) onBack();
  }, [onBack, openErrorKind, threadId]);

  // The focus the host asks for starts at the back arrow of the open errand, in the list on its search field or the
  // row just left, or on the column's frame while no quest is open (task 63).
  const place = focusPlaceOf(focus);
  useColumnFocusTarget(
    focus,
    place === null
      ? null
      : columnFocusIdsOf("errand", place, missionId === null ? "empty" : threadId === null ? "list" : "conversation"),
  );

  const rows = errandRowsOf(quest?.threads ?? []);
  const buttons = <ColumnButtons onClose={onClose} onExpand={onExpand} onFold={onFold} onShrink={onShrink} />;
  if (missionId === null) {
    return (
      <View style={local.column}>
        <View style={local.head}>{buttons}</View>
        <Text style={styles.muted}>Open a quest to see its errands.</Text>
      </View>
    );
  }
  if (threadId === null) {
    return (
      <View style={local.column}>
        <PanelList
          emptyText="No errand yet. Ask the quest to start one."
          header={<View style={local.head}>{buttons}</View>}
          listName="errands"
          onOpen={(id) => onOpenThread(ThreadId.make(id))}
          rows={rows}
          selectedId={null}
        />
      </View>
    );
  }
  return (
    <PaneThread
      chrome={buttons}
      client={client}
      leading={<BackButton label="Back to the errand list" onPress={onBack} />}
      missionId={missionId}
      onOpenMission={onOpenMission}
      onOpenThread={onOpenThread}
      threadId={threadId}
    />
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
        <ShrinkPaneButton label="Shrink the errand" nativeID={shrinkIdOf("errand")} onPress={onShrink} />
      ) : (
        <>
          {onExpand !== undefined && (
            <ExpandPaneButton label="Expand the errand" nativeID={expandIdOf("errand")} onPress={onExpand} />
          )}
          {onFold !== undefined && <FoldPaneButton label="Fold the errand" onPress={onFold} />}
        </>
      )}
      <ClosePaneButton label="Close the errand panel" onPress={onClose} />
    </View>
  );
}

/** The back arrow at the head of an open errand's title, which returns to the list. */
function BackButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const themed = useBackStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      hitSlop={6}
      nativeID={backIdOf("errand")}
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
  buttons: { alignItems: "center", flexDirection: "row", gap: 4 },
  column: { flex: 1, gap: 8, paddingBottom: 14, paddingHorizontal: paneGutter, paddingTop: 12 },
  head: { alignItems: "center", flexDirection: "row", gap: 8, justifyContent: "flex-end", paddingBottom: 8 },
});

const useBackStyles = makeThemedStyles((colors, { radii }) => ({
  control: { alignItems: "center", borderRadius: radii.sm, height: 28, justifyContent: "center", width: 28 },
  controlPressed: { backgroundColor: colors.controlHover },
}));
