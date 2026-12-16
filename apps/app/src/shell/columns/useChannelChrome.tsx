import { type ReactNode, useMemo } from "react";
import { ColumnPanelButton, ExpandPaneButton, FoldPaneButton, ShrinkPaneButton } from "../../ui/questHeaderButtons";
import { QuestsMark } from "../notchMarks";
import { expandIdOf, panelButtonIdOf, shrinkIdOf } from "./columnFocus";
import type { ColumnKind } from "./columnPlan";

/** What the channel's head asks of the host. */
export type ChannelChromeInput = {
  readonly expandColumn: (kind: ColumnKind) => void;
  readonly foldColumn: (kind: ColumnKind) => void;
  readonly isChannelExpanded: boolean;
  /** Whether an errand of the open quest needs the owner. */
  readonly isErrandUrgent: boolean;
  /** Whether two or more columns show, which the Fold and Expand buttons need. */
  readonly isFoldShown: boolean;
  /**
   * Whether the channel is the last column shown, so that its right edge carries the Quests notch. While that notch
   * stands and the quest column is away, the notch alone leads back: the head shows no second button with the same mark.
   */
  readonly isLastShown: boolean;
  readonly isQuestShown: boolean;
  /** Whether the open quest itself needs the owner. */
  readonly isQuestUrgent: boolean;
  readonly shrinkColumns: () => void;
  readonly toggleQuestPanel: () => void;
};

/**
 * The channel's head (tasks 07, 62 and 08): Shrink while it has all the room, Expand before Fold while another column
 * shows, and the quest panel's own button beside them, with the dot of what needs the owner while its column is away.
 * The button gives way to the Quests notch while the channel is the last column shown and the quest column is away.
 */
export function useChannelChrome(input: ChannelChromeInput): ReactNode {
  const {
    expandColumn,
    foldColumn,
    isChannelExpanded,
    isErrandUrgent,
    isFoldShown,
    isLastShown,
    isQuestShown,
    isQuestUrgent,
    shrinkColumns,
    toggleQuestPanel,
  } = input;
  const isQuestButtonShown = isQuestShown || !isLastShown;
  return useMemo(
    () => (
      <>
        {isChannelExpanded ? (
          <ShrinkPaneButton label="Shrink the channel" nativeID={shrinkIdOf("channel")} onPress={shrinkColumns} />
        ) : (
          <>
            {isFoldShown && (
              <ExpandPaneButton
                label="Expand the channel"
                nativeID={expandIdOf("channel")}
                onPress={() => expandColumn("channel")}
              />
            )}
            {isFoldShown && <FoldPaneButton label="Fold the channel" onPress={() => foldColumn("channel")} />}
          </>
        )}
        {isQuestButtonShown && (
          <ColumnPanelButton
            isShown={isQuestShown}
            label={isQuestShown ? "Hide quests" : "Show quests"}
            nativeID={panelButtonIdOf("quest")}
            needsOwner={!isQuestShown && (isErrandUrgent || isQuestUrgent)}
            onPress={toggleQuestPanel}
          >
            <QuestsMark />
          </ColumnPanelButton>
        )}
      </>
    ),
    [
      expandColumn,
      foldColumn,
      isChannelExpanded,
      isErrandUrgent,
      isFoldShown,
      isQuestButtonShown,
      isQuestShown,
      isQuestUrgent,
      shrinkColumns,
      toggleQuestPanel,
    ],
  );
}
