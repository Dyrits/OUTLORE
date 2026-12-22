import { type MissionId, type ThreadId, WorkspaceId } from "@outlore/contracts";
import {
  type ComponentProps,
  createContext,
  type MutableRefObject,
  memo,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Text } from "react-native";
import { ChroniclerConversation } from "../conversation/guildmaster";
import { PaneTabs } from "../conversation/paneTabs";
import { notifyTabChanged } from "../conversation/questTabMemory";
import type { ServiceClient } from "../foundation/client";
import { inOutpostOf } from "../foundation/outpostFilter";
import { allMissions } from "../foundation/queries";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { LoreScreen } from "../lore/lore";
import { OutpostPanel } from "../quests/questPanel";
import { ChannelHistory } from "./channelHistory";
import { ChannelQuests } from "./channelQuests";

/** The tabs of a channel's pane. */
export type ChannelTab = "Missives" | "Quests" | "Outpost" | "Rituals" | "History" | "Companions";

/** The tabs a channel's pane offers: the wide window's channel column has no Quests tab (realm-workspaces, task 09). */
export const channelTabNamesOf = ({
  hasOutpost,
  isTouch,
}: {
  hasOutpost: boolean;
  isTouch: boolean;
}): ReadonlyArray<ChannelTab> =>
  hasOutpost
    ? isTouch
      ? ["Missives", "Quests", "Rituals", "History", "Outpost", "Companions"]
      : ["Missives", "Outpost", "Rituals", "History", "Companions"]
    : isTouch
      ? ["Missives", "Quests", "Rituals", "History", "Companions"]
      : ["Missives", "Rituals", "History", "Companions"];

/** The tab a channel's pane starts on: with no Quests tab to open, the wide window never starts on it (task 09). */
export const initialChannelTabOf = ({
  hasListRequest,
  isTouch,
  remembered,
}: {
  hasListRequest: boolean;
  isTouch: boolean;
  remembered: ChannelTab | null;
}): ChannelTab =>
  isTouch
    ? hasListRequest
      ? "Quests"
      : (remembered ?? "Missives")
    : remembered === "Quests"
      ? "Missives"
      : (remembered ?? "Missives");

/** The tab a channel's pane last showed, kept by the screen so the pane opened beside the next quest starts there. */
export type ChannelTabMemory = MutableRefObject<{ channelId: string | null; tab: ChannelTab } | null>;

/** The quest open beside the channel: only its Quests list marks it, so the rest of the pane need not render when it changes. */
const OpenMissionContext = createContext<MissionId | undefined>(void 0);

/** The channel's Quests and Rituals list, which marks the open quest. */
function OpenMissionQuests(props: Omit<ComponentProps<typeof ChannelQuests>, "openMission">) {
  return <ChannelQuests {...props} openMission={useContext(OpenMissionContext)} />;
}

export const ChannelPane = memo(function ChannelPane({
  channel,
  chrome,
  client,
  listRequest,
  onBack,
  onOpenMission,
  onOpenThread,
  openMission,
  tabMemory,
}: {
  channel: { id: string | null; name: string };
  chrome?: ReactNode;
  client: ServiceClient;
  /** A press on the Quests notch: each new object opens the Quests tab. */
  listRequest?: object | undefined;
  onBack?: (() => void) | undefined;
  onOpenMission: (id: MissionId) => void;
  /** Opens an errand of a quest, from the History tab. */
  onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  openMission?: MissionId | undefined;
  tabMemory?: ChannelTabMemory | undefined;
}) {
  return (
    <OpenMissionContext.Provider value={openMission}>
      <ChannelBody
        channel={channel}
        chrome={chrome}
        client={client}
        key={channel.id ?? "borderlands"}
        listRequest={listRequest}
        onBack={onBack}
        onOpenMission={onOpenMission}
        onOpenThread={onOpenThread}
        tabMemory={tabMemory}
      />
    </OpenMissionContext.Provider>
  );
});

export function QuestStartFailure({ failure }: { failure: string | null }) {
  const local = useLocalStyles();
  return failure === null ? null : (
    <Text accessibilityRole="alert" style={local.failure}>
      {failure}
    </Text>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  failure: { bottom: 8, color: colors.dangerText, fontSize: fontSizes.xs, left: 12, position: "absolute" },
}));

/**
 * A channel's pane (conversation panes): Missives is its conversation, History lists all of the quests by recency
 * with their errands, and the narrow window's Quests tab lists the outpost's quests in the same pane; the wide
 * window's channel column has no Quests tab, because the quest column lists them (realm-workspaces, task 09). The
 * tab resets with the channel, so each outpost opens on its conversation, and stays when a quest opens.
 */
const ChannelBody = memo(function ChannelBody({
  channel,
  chrome,
  client,
  listRequest,
  onBack,
  onOpenMission,
  onOpenThread,
  tabMemory,
}: {
  channel: { id: string | null; name: string };
  chrome?: ReactNode;
  client: ServiceClient;
  listRequest?: object | undefined;
  onBack?: (() => void) | undefined;
  onOpenMission: (id: MissionId) => void;
  onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  tabMemory?: ChannelTabMemory | undefined;
}) {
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
    notifyTabChanged();
  }, [tab, channel.id, tabMemory]);
  useEffect(() => {
    // A request to list the quests opens the Quests tab, which only the narrow window has.
    if (listRequest !== undefined && isTouch) setTab("Quests");
  }, [listRequest, isTouch]);
  const id = channel.id === null ? null : WorkspaceId.make(channel.id);
  const { data } = useServiceQuery(client, allMissions);
  const outpost = data?.workspaces.find((each) => each.id === id) ?? null;
  const [isLoreOpen, setLoreOpen] = useState(false);
  const openLore = useCallback(() => setLoreOpen(true), []);
  const closeLore = useCallback(() => setLoreOpen(false), []);
  const outpostMissions = useMemo(
    () => (outpost === null ? [] : inOutpostOf(data?.missions ?? [], outpost.id, "Quest")),
    [data?.missions, outpost],
  );
  const channelProp = useMemo(() => ({ id, name: channel.name }), [id, channel.name]);
  const outpostPanel =
    outpost === null ? undefined : isLoreOpen ? (
      <LoreScreen
        client={client}
        onBack={closeLore}
        threadId={null}
        title={`Lore · ${outpost.name}`}
        workspaceId={outpost.id}
      />
    ) : (
      <OutpostPanel
        client={client}
        key={outpost.id}
        missions={outpostMissions}
        onOpenLore={openLore}
        onSelect={onOpenMission}
        outpost={outpost}
      />
    );
  const revealConversation = useCallback(() => setTab("Missives"), []);
  return (
    <ChroniclerConversation
      alternateBody={
        tab === "Quests" || tab === "Rituals" ? (
          <OpenMissionQuests
            client={client}
            isTouch={onBack !== undefined}
            key={tab}
            onOpen={onOpenMission}
            outpostId={id}
            show={tab}
          />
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
        ) : undefined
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
      onOutpost={() => {}}
      onRevealTarget={revealConversation}
      outpostPath={null}
      tabs={
        <PaneTabs
          isTouch={isTouch}
          names={channelTabNamesOf({ hasOutpost: outpost !== null, isTouch })}
          onSelect={setTab}
          selected={tab}
        />
      }
      viewing={{ screen: "Channel" }}
    />
  );
});
