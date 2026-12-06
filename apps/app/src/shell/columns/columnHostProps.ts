import type { MissionId, ThreadId } from "@outlore/contracts";
import type { QuestTabMemory } from "../../conversation/questTabMemory";
import type { ServiceClient } from "../../foundation/client";
import type { ChannelTabMemory } from "../channelPane";
import type { ChannelRequest } from "../location";

/** What the window asks of the column host. */
export type ColumnHostProps = {
  /** What the window last asked of the channel's place: an Outpost pressed, or something pointing at the channel. */
  readonly channelRequest?: ChannelRequest | null | undefined;
  readonly client: ServiceClient;
  /** Incremented each time the window names an errand, also the one already open: the errand panel then comes back. */
  readonly errandOpenCount?: number;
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
