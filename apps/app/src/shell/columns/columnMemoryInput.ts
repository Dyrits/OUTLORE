import type { MissionId, ThreadId } from "@outlore/contracts";
import type { Dispatch, SetStateAction } from "react";
import type { QuestTabMemory } from "../../conversation/questTabMemory";
import type { ChannelTabMemory } from "../channelPane";
import type { ChannelRequest } from "../location";
import type { ColumnState } from "./columnState";
import type { useQuestPanes } from "./useQuestPanes";

/** What the columns' memory is given: the window's openings, the quest the columns stand on, and the state it moves. */
export type ColumnMemoryInput = {
  /** What the window last asked of the channel's place: an Outpost pressed, or something pointing at the channel. */
  readonly channelRequest: ChannelRequest | null;
  /** The columns' state, which the memory loads and the window's openings move. */
  readonly columns: ColumnState;
  /** A request to bring the errand panel back, from outside the columns; each new object is one. */
  readonly errandsRequest: object | null;
  /** Incremented each time the owner opens an errand, also one that is already open. */
  readonly errandOpenCount: number;
  /** The open quest, or null for the channel and the quest list alone. */
  readonly missionId: MissionId | null;
  /** Opens a quest: the quest panel shows it, from anywhere. */
  readonly onOpenMission: (missionId: MissionId) => void;
  /** Names the errand the open quest has open, or none for its errand list. */
  readonly onOpenThread: (threadId: ThreadId | null) => void;
  /** Incremented each time the owner opens a quest. */
  readonly openCount: number;
  /** The errand the window has open, or null. */
  readonly openThread: ThreadId | null;
  /** What the host reads of the open quest: its Outpost's channel, and its own detail and threads. */
  readonly quest: ReturnType<typeof useQuestPanes>;
  /** The quest column's last tab, which each place keeps. */
  readonly questTabMemory: QuestTabMemory;
  /** Moves the columns' state. */
  readonly setColumns: Dispatch<SetStateAction<ColumnState>>;
  /** Shows or hides the quest column's list, which a quest opening leaves. */
  readonly setQuestListShown: Dispatch<SetStateAction<boolean>>;
  /** The channel column's last tab, which each place keeps. */
  readonly tabMemory: ChannelTabMemory | undefined;
};
