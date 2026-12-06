import type { MissionId, ThreadId } from "@outlore/contracts";
import { type Dispatch, type SetStateAction, useCallback } from "react";
import { type FocusRequest, panelButtonIdOf, rowFocusOf, startFocus } from "./columnFocus";
import type { ColumnKind } from "./columnPlan";
import {
  type ColumnState,
  closedColumn,
  expandedColumn,
  foldedColumn,
  revealedColumn,
  toggledColumn,
  unexpandedColumns,
} from "./columnState";
import { useColumnFocus } from "./useColumnFocus";

// The gestures of the columns' buttons and notches (realm-workspaces, tasks 62, 08 and 63): each moves the columns' state
// and asks where the focus goes, so the commit that applies the gesture settles both.

/** What the gestures are given: the state they move, what the plan says of it, and the window's openings. */
export type ColumnGesturesInput = {
  /** The columns' state, which the gestures move. */
  readonly columns: ColumnState;
  /** Whether the errand column shows: its button hides it then, and shows it otherwise. */
  readonly isErrandShown: boolean;
  /** Whether two or more columns show, which is when each head offers Fold and Expand. */
  readonly isFoldShown: boolean;
  /** Whether the columns are in view: a parked host neither hears Escape nor moves a focus. */
  readonly isParked: boolean;
  /** Whether the quest column shows: its button hides it then, and shows it otherwise. */
  readonly isQuestShown: boolean;
  /** The open quest, or null for the channel and the quest list alone. */
  readonly missionId: MissionId | null;
  /** Reads the ids of the notches on the shown columns' edges after each commit, which say what brings an away column back. */
  readonly notchIds: () => ReadonlyArray<string>;
  /** Opens a quest: the quest panel shows it, from anywhere. */
  readonly onOpenMission: (missionId: MissionId) => void;
  /** Names the errand the open quest has open, or none for its errand list. */
  readonly onOpenThread: (threadId: ThreadId | null) => void;
  /** The errand the window has open, or null. */
  readonly openThread: ThreadId | null;
  /** Moves the columns' state. */
  readonly setColumns: Dispatch<SetStateAction<ColumnState>>;
  /** Shows or hides the quest column's list, which a quest opening leaves. */
  readonly setQuestListShown: Dispatch<SetStateAction<boolean>>;
  /** The columns shown, from the left. */
  readonly shown: ReadonlyArray<ColumnKind>;
};

/** The gestures the host's buttons and notches make, and the focus request each column is handed. */
export type ColumnGestures = {
  /** Returns from the open errand to its list, the focus going to the row just left. */
  readonly backFromErrand: () => void;
  /** Returns from the open quest to its list, the focus going to the row just left. */
  readonly backFromQuest: () => void;
  /** Closes the errand panel. */
  readonly closeErrand: () => void;
  /** Closes the quest panel. */
  readonly closeQuest: () => void;
  /** Expands a column to fill the room of the columns, which the channel's Expand button makes; a panel's comes made. */
  readonly expandColumn: (kind: ColumnKind) => void;
  /** Folds a column, which the channel's Fold button makes; a panel's Fold comes made for its column. */
  readonly foldColumn: (kind: ColumnKind) => void;
  /** The focus request a column is to act on, or null when it is another's. */
  readonly focusFor: (column: ColumnKind) => FocusRequest | null;
  /** Opens the open quest's errand list from its notch. */
  readonly onErrandList: () => void;
  /** Expands the errand column; undefined while the host offers no Expand. */
  readonly onExpandErrand: (() => void) | undefined;
  /** Expands the quest column; undefined while the host offers no Expand. */
  readonly onExpandQuest: (() => void) | undefined;
  /** Folds the errand column, which closes it; undefined while the host offers no Fold. */
  readonly onFoldErrand: (() => void) | undefined;
  /** Folds the quest column; undefined while the host offers no Fold. */
  readonly onFoldQuest: (() => void) | undefined;
  /** Opens the Outpost's quest list from its notch. */
  readonly onQuestList: () => void;
  /** Brings an away column back, which its own notch makes. */
  readonly onReveal: (kind: ColumnKind) => void;
  /** Ends the Expand of the errand column; undefined while it is not expanded. */
  readonly onShrinkErrand: (() => void) | undefined;
  /** Ends the Expand of the quest column; undefined while it is not expanded. */
  readonly onShrinkQuest: (() => void) | undefined;
  /** Opens an errand in the errand column. */
  readonly openErrand: (threadId: ThreadId) => void;
  /** Opens a quest, which shows in the quest column from anywhere in the columns. */
  readonly openQuest: (id: MissionId) => void;
  /** Ends the Expand, which the channel's Shrink button makes; a panel's Shrink comes made for its column. */
  readonly shrinkColumns: () => void;
  /** Hides the errand panel while its column shows, and shows it otherwise; the top bar's button makes it. */
  readonly toggleErrandPanel: () => void;
  /** Hides the quest panel while its column shows, and shows it otherwise; the channel's button makes it. */
  readonly toggleQuestPanel: () => void;
};

/**
 * Makes the columns' gestures. Each asks where the focus goes before it moves the state (task 63): a fold or a close
 * sends the focus to what brings the column back, a column brought back or an opened conversation takes it where it
 * starts, going back to a list rests it on the row just left, and Shrink and Escape send it on to the Expand button.
 */
export function useColumnGestures({
  columns,
  isErrandShown,
  isFoldShown,
  isParked,
  isQuestShown,
  missionId,
  notchIds,
  onOpenMission,
  onOpenThread,
  openThread,
  setColumns,
  setQuestListShown,
  shown,
}: ColumnGesturesInput): ColumnGestures {
  const { endExpand, focusFor, gesture } = useColumnFocus({
    expanded: columns.expanded,
    isActive: !isParked,
    notchIds,
    onEndExpand: () => setColumns((state) => unexpandedColumns(state)),
    shown,
  });

  // A quest opened from anywhere in the columns shows in the quest column: the focus follows it there when the control
  // that opened it went away, as a row of the list does, or the New quest notch once the quest it started opens.
  const openQuest = useCallback(
    (id: MissionId) =>
      gesture({ target: { column: "quest", focus: startFocus } }, () => {
        onOpenMission(id);
        setQuestListShown(false);
      }),
    [gesture, onOpenMission, setQuestListShown],
  );

  // A panel's own button keeps the focus when it is pressed, so the request names it as the origin the focus moves from.
  const toggleErrandPanel = useCallback(
    () =>
      gesture(
        isErrandShown
          ? { originId: panelButtonIdOf("errand"), target: { returnOf: "errand" } }
          : { originId: panelButtonIdOf("errand"), target: { column: "errand", focus: startFocus } },
        () => setColumns((state) => toggledColumn(state, "errand", isErrandShown)),
      ),
    [gesture, isErrandShown, setColumns],
  );
  const toggleQuestPanel = useCallback(
    () =>
      gesture(
        isQuestShown
          ? { originId: panelButtonIdOf("quest"), target: { returnOf: "quest" } }
          : { originId: panelButtonIdOf("quest"), target: { column: "quest", focus: startFocus } },
        () => setColumns((state) => toggledColumn(state, "quest", isQuestShown)),
      ),
    [gesture, isQuestShown, setColumns],
  );

  // Fold and bring back, which the Fold buttons and the notches of the columns do (specification, Fold and notches).
  const foldColumn = useCallback(
    (kind: ColumnKind) =>
      gesture({ target: { returnOf: kind } }, () => setColumns((state) => foldedColumn(state, kind))),
    [gesture, setColumns],
  );
  const onReveal = useCallback(
    (kind: ColumnKind) =>
      gesture({ target: { column: kind, focus: startFocus } }, () =>
        setColumns((state) => revealedColumn(state, kind)),
      ),
    [gesture, setColumns],
  );
  const onFoldQuest = isFoldShown ? () => foldColumn("quest") : void 0;
  const onFoldErrand = isFoldShown ? () => foldColumn("errand") : void 0;

  // Expand gives one column all the room; Shrink, a notch, a Show button or an opening ends it, which the columns'
  // state settles. The expanded column shows alone, so it has neither Expand nor Fold, only Shrink.
  const expandColumn = useCallback(
    (kind: ColumnKind) =>
      gesture({ target: { shrink: kind } }, () => setColumns((state) => expandedColumn(state, kind))),
    [gesture, setColumns],
  );
  const shrinkColumns = endExpand;
  const onExpandQuest = isFoldShown ? () => expandColumn("quest") : void 0;
  const onExpandErrand = isFoldShown ? () => expandColumn("errand") : void 0;
  const onShrinkQuest = columns.expanded === "quest" ? shrinkColumns : void 0;
  const onShrinkErrand = columns.expanded === "errand" ? shrinkColumns : void 0;

  // The list notches bring their panel back on its list: the quest panel's list, and the errand panel's with no errand.
  const onQuestList = useCallback(
    () =>
      gesture({ target: { column: "quest", focus: startFocus } }, () => {
        setColumns((state) => revealedColumn(state, "quest"));
        setQuestListShown(true);
      }),
    [gesture, setColumns, setQuestListShown],
  );
  const onErrandList = useCallback(
    () =>
      gesture({ target: { column: "errand", focus: startFocus } }, () => {
        setColumns((state) => revealedColumn(state, "errand"));
        onOpenThread(null);
      }),
    [gesture, onOpenThread, setColumns],
  );

  // Going back from an open quest or errand to its list sends the focus to the row just left, and closing a column to
  // what brings it back. An errand opened in the errand column shows there, the focus following it from a row of the
  // list that went away.
  const backFromQuest = () =>
    gesture({ target: { column: "quest", focus: missionId === null ? startFocus : rowFocusOf(missionId) } }, () =>
      setQuestListShown(true),
    );
  const backFromErrand = () =>
    gesture({ target: { column: "errand", focus: openThread === null ? startFocus : rowFocusOf(openThread) } }, () =>
      onOpenThread(null),
    );
  const closeQuest = () =>
    gesture({ target: { returnOf: "quest" } }, () => setColumns((state) => closedColumn(state, "quest")));
  const closeErrand = () =>
    gesture({ target: { returnOf: "errand" } }, () => setColumns((state) => closedColumn(state, "errand")));
  const openErrand = (threadId: ThreadId) =>
    gesture({ target: { column: "errand", focus: startFocus } }, () => onOpenThread(threadId));

  return {
    backFromErrand,
    backFromQuest,
    closeErrand,
    closeQuest,
    expandColumn,
    focusFor,
    foldColumn,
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
  };
}
