import { useCallback, useEffect, useState } from "react";
import type { ChannelRequest } from "../location";
import { readSidePanelHidden, readSidePanelTabs, rememberSidePanelHidden, rememberSidePanelTabs } from "../railStorage";
import { type AddableTab, addedTabsOf, type PanelTab, tabAfterClose } from "./panelTabs";
import { changesOf, isPanelShownOnArrival, type Openings } from "./stageRules";

/** What the panel's visibility, tab and Expand follow. */
export type PanelStateInput = {
  /** What the window last asked of the channel's place. */
  readonly channelRequest: ChannelRequest | null;
  readonly errandOpenCount: number;
  /** True while a quest is open, as the stage appears or later. */
  readonly isQuestOpen: boolean;
  readonly openCount: number;
  /** What outlives a stage, so that a stage that comes back knows what was already open: the window's client. */
  readonly window: object;
};

const openingsSeen = new WeakMap<object, Openings>();

/** Whether the panel shows, the tabs added to it, which one it is on and whether it is expanded. */
export function usePanelState({ channelRequest, errandOpenCount, isQuestOpen, openCount, window }: PanelStateInput) {
  const [isPanelShown, setPanelShown] = useState(() =>
    isPanelShownOnArrival({
      before: openingsSeen.get(window) ?? null,
      isHidden: readSidePanelHidden(),
      isQuestOpen,
      now: { errandOpenCount, openCount },
    }),
  );
  useEffect(() => {
    openingsSeen.set(window, { errandOpenCount, openCount });
  }, [errandOpenCount, openCount, window]);
  const [tab, setTab] = useState<PanelTab>("Quests");
  const [isExpanded, setExpanded] = useState(false);
  const [addedTabs, setAddedTabs] = useState(() => addedTabsOf(readSidePanelTabs()));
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

  useEffect(() => rememberSidePanelTabs(addedTabs), [addedTabs]);

  const addTab = useCallback((name: AddableTab) => {
    setAddedTabs((added) => (added.includes(name) ? added : [...added, name]));
    setTab(name);
  }, []);
  /** Closes an added tab, and leaves it for the one before it among those on show. */
  const closeTab = useCallback((name: PanelTab, shown: ReadonlyArray<PanelTab>) => {
    setAddedTabs((added) => added.filter((each) => each !== name));
    setTab(tabAfterClose(shown, name));
  }, []);
  const hidePanel = useCallback(() => {
    setPanelShown(false);
    setExpanded(false);
  }, []);
  const showPanel = useCallback(() => setPanelShown(true), []);
  const toggleExpand = useCallback(() => setExpanded((was) => !was), []);
  const markOwnChannelRequest = useCallback(() => setOwnChannelRequest(true), []);
  return {
    addedTabs,
    addTab,
    closeTab,
    hidePanel,
    isExpanded,
    isPanelShown,
    markOwnChannelRequest,
    setTab,
    showPanel,
    tab,
    toggleExpand,
  };
}
