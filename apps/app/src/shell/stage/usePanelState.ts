import { useCallback, useEffect, useState } from "react";
import type { ChannelRequest } from "../location";
import { readSidePanelHidden, rememberSidePanelHidden } from "../railStorage";
import type { PanelTab } from "./sidePanel";
import { changesOf } from "./stageRules";

/** What the panel's visibility, tab and Expand follow. */
export type PanelStateInput = {
  /** What the window last asked of the channel's place. */
  readonly channelRequest: ChannelRequest | null;
  readonly errandOpenCount: number;
  /** True while a quest is open, as the stage appears or later. */
  readonly isQuestOpen: boolean;
  readonly openCount: number;
};

/** Whether the panel shows, which tab it is on and whether it is expanded. */
export function usePanelState({ channelRequest, errandOpenCount, isQuestOpen, openCount }: PanelStateInput) {
  // A quest open as the stage appears shows, even where the owner had hidden the panel.
  const [isPanelShown, setPanelShown] = useState(() => isQuestOpen || !readSidePanelHidden());
  const [tab, setTab] = useState<PanelTab>("Quests");
  const [isExpanded, setExpanded] = useState(false);
  // Set by the panel's own way back to the list, whose request for the channel leaves an expanded panel as it is.
  const [isOwnChannelRequest, setOwnChannelRequest] = useState(false);
  const asks = { channelRequest, errandOpenCount, openCount };
  const [seen, setSeen] = useState(asks);
  if (
    seen.channelRequest !== channelRequest ||
    seen.errandOpenCount !== errandOpenCount ||
    seen.openCount !== openCount
  ) {
    setSeen(asks);
    const { isChannelAsked, isOpening } = changesOf(seen, asks, isQuestOpen);
    if (isOpening) {
      setPanelShown(true);
      setTab("Quests");
    }
    if (isChannelAsked) {
      // Pressing an Outpost, or anything that points at the channel, brings back its quest list and its conversation.
      if (!isOwnChannelRequest) {
        setExpanded(false);
        setTab("Quests");
      }
      setOwnChannelRequest(false);
    }
  }
  // Remembered as last seen, however the panel came to show or hide.
  useEffect(() => rememberSidePanelHidden(!isPanelShown), [isPanelShown]);

  const hidePanel = useCallback(() => {
    setPanelShown(false);
    setExpanded(false);
  }, []);
  const showPanel = useCallback(() => setPanelShown(true), []);
  const toggleExpand = useCallback(() => setExpanded((was) => !was), []);
  const markOwnChannelRequest = useCallback(() => setOwnChannelRequest(true), []);
  return { hidePanel, isExpanded, isPanelShown, markOwnChannelRequest, setTab, showPanel, tab, toggleExpand };
}
