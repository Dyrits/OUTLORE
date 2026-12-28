import { type MissionId, type ThreadId, WorkspaceId } from "@outlore/contracts";
import { type MutableRefObject, memo, type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { ChroniclerConversation } from "../conversation/guildmaster";
import { PaneTabs } from "../conversation/paneTabs";
import type { ServiceClient } from "../foundation/client";
import { inOutpostOf } from "../foundation/outpostFilter";
import { allMissions, listedMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useChannelListing } from "../realms";
import { ChannelHistory } from "./channelHistory";
import { ChannelQuests } from "./channelQuests";
import { ChannelRituals } from "./channelRituals";
import type { ChannelTab } from "./channelTabs";
import { OutpostSection } from "./outpostSection";

export type { ChannelTab } from "./channelTabs";

/** The tabs a channel's pane offers; only an Outpost has a tab about itself. */
export const channelTabNamesOf = ({ hasOutpost }: { hasOutpost: boolean }): ReadonlyArray<ChannelTab> => [
  "Missives",
  "Quests",
  "Rituals",
  "History",
  ...(hasOutpost ? (["Outpost"] as const) : []),
  "Companions",
];

/** The tab a channel's pane starts on; only a narrow window asks for the list (task 09). */
export const initialChannelTabOf = ({
  hasListRequest,
  isTouch,
  remembered,
}: {
  hasListRequest: boolean;
  isTouch: boolean;
  remembered: ChannelTab | null;
}): ChannelTab => (isTouch && hasListRequest ? "Quests" : (remembered ?? "Missives"));

/** The tab a channel's pane last showed, kept by the screen so the pane opened beside the next quest starts there. */
export type ChannelTabMemory = MutableRefObject<{ channelId: string | null; tab: ChannelTab } | null>;

export const ChannelPane = memo(function ChannelPane(props: ChannelPaneProps) {
  return <ChannelBody {...props} key={props.channel.id ?? "borderlands"} />;
});

type ChannelPaneProps = {
  channel: { id: string | null; name: string };
  chrome?: ReactNode;
  client: ServiceClient;
  /** Whether the pane draws its tabs; the stage keeps the channel to its conversation and lists the rest in its panel. */
  hasTabs?: boolean;
  /** A request to list the quests: each new object opens the Quests tab. */
  listRequest?: object | undefined;
  onBack?: (() => void) | undefined;
  onOpenMission: (id: MissionId) => void;
  /** Opens an errand of a quest, from the History tab. */
  onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  tabMemory?: ChannelTabMemory | undefined;
};

/**
 * A channel's pane (conversation panes): Missives is its conversation, Quests and Rituals list the outpost's work, and
 * History lists all of the quests by recency with their errands. The tab resets with the channel, so each outpost opens
 * on its conversation, and stays when a quest opens.
 */
const ChannelBody = memo(function ChannelBody({
  channel,
  chrome,
  client,
  hasTabs = true,
  listRequest,
  onBack,
  onOpenMission,
  onOpenThread,
  tabMemory,
}: ChannelPaneProps) {
  const isTouch = onBack !== undefined;
  // Opening a quest remounts the panes; the channel's pane starts on the tab it showed, if it is the same channel.
  const remembered = tabMemory?.current?.channelId === channel.id ? tabMemory.current.tab : null;
  const [tab, setTab] = useState<ChannelTab>(() =>
    initialChannelTabOf({ hasListRequest: listRequest !== undefined, isTouch, remembered }),
  );
  useEffect(() => {
    if (tabMemory === undefined) return;
    if (tabMemory.current?.channelId === channel.id && tabMemory.current.tab === tab) return;
    tabMemory.current = { channelId: channel.id, tab };
  }, [tab, channel.id, tabMemory]);
  useEffect(() => {
    // A request to list the quests, which only the narrow window makes, opens the Quests tab.
    if (listRequest !== undefined && isTouch) setTab("Quests");
  }, [listRequest, isTouch]);
  const id = channel.id === null ? null : WorkspaceId.make(channel.id);
  const { data } = useServiceQuery(client, allMissions);
  const outpost = data?.workspaces.find((each) => each.id === id) ?? null;
  const [isLoreOpen, setLoreOpen] = useState(false);
  const outpostMissions = useMemo(
    () => (outpost === null ? [] : inOutpostOf(data?.missions ?? [], outpost.id, "Quest")),
    [data?.missions, outpost],
  );
  // Counted as the Quests tab lists them, so the two agree.
  const listing = useChannelListing(client, listedMissions, id);
  const questCount = inOutpostOf(listing.data?.missions ?? [], id, "Quest").length;
  const channelProp = useMemo(() => ({ id, name: channel.name }), [id, channel.name]);
  const outpostPanel =
    outpost === null ? (
      void 0
    ) : (
      <OutpostSection
        client={client}
        isLoreOpen={isLoreOpen}
        missions={outpostMissions}
        onLore={setLoreOpen}
        onOpenMission={onOpenMission}
        outpost={outpost}
      />
    );
  const List = tab === "Rituals" ? ChannelRituals : ChannelQuests;
  const revealConversation = useCallback(() => setTab("Missives"), []);
  return (
    <ChroniclerConversation
      alternateBody={
        tab === "Quests" || tab === "Rituals" ? (
          <List client={client} isTouch={onBack !== undefined} key={tab} onOpen={onOpenMission} outpostId={id} />
        ) : tab === "History" ? (
          <ChannelHistory
            client={client}
            isTouch={onBack !== undefined}
            onOpen={onOpenMission}
            onOpenThread={onOpenThread}
            outpostId={id}
          />
        ) : tab === "Outpost" ? (
          outpostPanel
        ) : (
          void 0
        )
      }
      channel={channelProp}
      chrome={chrome}
      client={client}
      companions={{
        isSelected: tab === "Companions",
        onOpen: () => setTab(tab === "Companions" ? "Missives" : "Companions"),
      }}
      onBack={onBack}
      onOpenMission={onOpenMission}
      onOpenThread={onOpenThread}
      onRevealTarget={revealConversation}
      tabs={
        hasTabs ? (
          <PaneTabs
            counts={{ Quests: questCount }}
            isTouch={isTouch}
            names={channelTabNamesOf({ hasOutpost: outpost !== null })}
            onSelect={setTab}
            selected={tab}
          />
        ) : tab === "Companions" ? (
          // The one view the composer opens over the conversation: its tabs are the way back.
          <PaneTabs names={["Missives", "Companions"]} onSelect={setTab} selected={tab} />
        ) : (
          void 0
        )
      }
      viewing={{ screen: "Channel" }}
    />
  );
});
