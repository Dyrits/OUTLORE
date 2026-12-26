import type { ReactNode } from "react";
import { Conversation } from "../conversation/conversation";
import type { ServiceClient } from "../foundation/client";
import type { Destination, Navigation } from "./appScreen";
import { ChannelPane, type ChannelTabMemory } from "./channelPane";
import { HeaderScope } from "./headerScope";
import { keptOriginOf } from "./location";
import { ParkedLayer } from "./parkedLayer";
import { PhoneErrandStarter } from "./phoneErrandStarter";
import type { Place } from "./placeCatalog";
import { narrowLayersOf } from "./windowLayers";

/** Draws a narrow window's layers: the channel and quest that stay mounted, and what covers them. */
export function NarrowAppScreen({
  channelTab,
  client,
  navigation,
  ritualForm,
  screens,
  view,
}: {
  channelTab: ChannelTabMemory;
  client: ServiceClient;
  navigation: Navigation;
  ritualForm: ReactNode;
  screens: Record<Place, ReactNode>;
  view: Destination;
}) {
  const { channel, openMission } = view;
  const layers = narrowLayersOf(view);
  const cover = layers.cover === null ? null : layers.cover === "RitualForm" ? ritualForm : screens[layers.cover];
  const conversationLayer =
    layers.quest === null || openMission === null ? null : (
      <>
        <ParkedLayer isShown={layers.quest.isShown}>
          <HeaderScope isActive={layers.quest.isShown}>
            <Conversation
              client={client}
              key={`${openMission}:${view.openCount}`}
              missionId={openMission}
              onBack={navigation.backFromQuest}
              onNewErrand={() => navigation.setErrandStarter(true)}
              onOpenMission={(id) => navigation.openMission(id, keptOriginOf(view.questReturn))}
              onSelectThread={navigation.selectThread}
              onSetDetails={navigation.showDetails}
              selectedThreadId={view.openThread}
              shouldShowErrandsInitially={view.errandsRequest !== null}
            />
          </HeaderScope>
        </ParkedLayer>
        {layers.isErrandStarterShown && (
          <ParkedLayer isShown={true}>
            <PhoneErrandStarter
              client={client}
              missionId={openMission}
              onClose={() => navigation.setErrandStarter(false)}
              onOpened={(threadId) => navigation.selectThread(threadId)}
            />
          </ParkedLayer>
        )}
      </>
    );

  if (layers.channel !== null && channel !== null) {
    return (
      <>
        <ParkedLayer isShown={layers.channel.isShown}>
          <HeaderScope isActive={layers.channel.isShown}>
            <ChannelPane
              channel={channel}
              client={client}
              listRequest={channel.questsRequest ?? void 0}
              onBack={() => navigation.goTo("Outposts")}
              onOpenMission={(id) => navigation.openMission(id, "channel")}
              onOpenThread={(missionId, threadId) => navigation.openThread(missionId, threadId, "channel")}
              tabMemory={channelTab}
            />
          </HeaderScope>
        </ParkedLayer>
        {conversationLayer}
        {cover}
      </>
    );
  }
  if (conversationLayer !== null) {
    return (
      <>
        {conversationLayer}
        {cover}
      </>
    );
  }
  return cover;
}
