import type { MissionId, ThreadId } from "@outlore/contracts";
import type { QuestTabMemory } from "../conversation/questTabMemory";
import type { ServiceClient } from "../foundation/client";
import type { ChannelTabMemory } from "./channelPane";

/** What the window asks of the pane host. */
export type PaneHostProps = {
  client: ServiceClient;
  errandsRequest: object | null;
  /** Whether the outpost's channel was open when this quest opened: it then stays open beside the quest. */
  isChannelOpen?: boolean;
  /** Whether the Workshop covers the panes: they stay as they are, out of sight, and take no part in the details panel. */
  isParked?: boolean;
  /** The channel to show while no quest is open. */
  listedChannel?: { id: string | null; name: string } | undefined;
  /** The open quest, or null for the channel alone. */
  missionId: MissionId | null;
  /** Told whether the channel pane is open, so the next quest to open can keep it so. */
  onChannelOpen?: (isOpen: boolean) => void;
  /** Opens an errand of any quest, from the channel pane's History tab. */
  onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  onOpenMission: (missionId: MissionId) => void;
  /** Names the thread the window has open, or none. */
  onOpenThread: (threadId: ThreadId | null) => void;
  /** Told that the panes have taken the request to open a thread into a new split. */
  onSplitHandled: () => void;
  /** Incremented each time the owner selects a quest, so its pane comes back if folded or closed. */
  openCount?: number;
  /** The thread the window has open, or null for the quest as its Arrangement was left. */
  openThread: ThreadId | null;
  /** The thread asked into a new split, as Quick open's second Enter does. */
  pendingPaneSplit: ThreadId | null;
  /** The quest pane's last tab, so the pane of the next quest to open starts on it. */
  questTabMemory: QuestTabMemory;
  /** A request from the channel's own page to list its quests; each new object opens the Quests tab. */
  questsRequest?: object | null | undefined;
  /** Incremented each time Reopen the last closed pane is asked for from outside the panes. */
  reopenPaneCount: number;
  /** The channel pane's last tab, so the pane of the next quest to open starts on it. */
  tabMemory?: ChannelTabMemory | undefined;
};
