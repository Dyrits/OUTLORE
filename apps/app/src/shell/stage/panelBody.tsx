import { type MissionId, type ThreadId, WorkspaceId } from "@outlore/contracts";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import type { ServiceClient } from "../../foundation/client";
import { ChannelQuests } from "../channelQuests";
import { ShownScope } from "../shownScope";
import { BackButton } from "./backButton";
import { ChannelDetails, type ChannelSection } from "./channelDetails";
import { ErrandPane } from "./errandPane";
import { QuestDetails } from "./questDetails";
import { QuestPane } from "./questPane";
import type { PanelTab } from "./sidePanel";
import type { PanelView } from "./stageRules";

const noop = () => {};

/** What the panel's body draws from. */
export type PanelBodyProps = {
  readonly client: ServiceClient;
  /** The errand named by the window, if the view is one. */
  readonly errandThreadId: ThreadId | null;
  /** True while another screen covers the stage, which then leaves no quest or errand by itself. */
  readonly isParked: boolean;
  readonly missionId: MissionId | null;
  readonly onCloseErrand: () => void;
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onOpenMission: (id: MissionId) => void;
  readonly onOpenThread: (threadId: ThreadId | null) => void;
  /** Opens a thread of the quest from Details, which shows it under Quests. */
  readonly onOpenThreadInQuests: (threadId: ThreadId) => void;
  readonly onSection: (section: ChannelSection | null) => void;
  readonly onShowList: () => void;
  readonly outpostId: string | null;
  readonly section: ChannelSection | null;
  readonly tab: PanelTab;
  readonly topThreadId: ThreadId | null;
  readonly view: PanelView;
};

/**
 * What the panel shows under its tabs. The open quest's conversation and its open errand stay mounted under Details and
 * under one another, so what was typed or attached, and where the owner had scrolled, are there on the way back.
 */
export function PanelBody({
  client,
  errandThreadId,
  isParked,
  missionId,
  onCloseErrand,
  onOpenErrand,
  onOpenMission,
  onOpenThread,
  onOpenThreadInQuests,
  onSection,
  onShowList,
  outpostId,
  section,
  tab,
  topThreadId,
  view,
}: PanelBodyProps) {
  const isQuests = tab === "Quests";
  const detailsThreadId = errandThreadId ?? topThreadId;
  return (
    <>
      {missionId === null ? (
        <Layer isShown={isQuests} key="list">
          <ChannelQuests
            client={client}
            hasNewButton={false}
            key={outpostId ?? "borderlands"}
            onOpen={onOpenMission}
            outpostId={outpostId === null ? null : WorkspaceId.make(outpostId)}
          />
        </Layer>
      ) : (
        <Layer isShown={isQuests && view === "quest"} key="quest">
          <QuestPane
            client={client}
            key={outpostId ?? "borderlands"}
            leading={<BackButton label="Back to the quests" onPress={onShowList} />}
            missionId={missionId}
            onGone={isParked ? noop : onShowList}
            onOpenMission={onOpenMission}
            onOpenThread={onOpenThread}
            threadId={topThreadId}
          />
        </Layer>
      )}
      {missionId !== null && errandThreadId !== null && (
        <Layer isShown={isQuests} key="errand">
          <ErrandPane
            client={client}
            key={errandThreadId}
            missionId={missionId}
            onBack={onCloseErrand}
            onGone={isParked ? noop : onCloseErrand}
            onOpenMission={onOpenMission}
            onOpenThread={onOpenThread}
            threadId={errandThreadId}
          />
        </Layer>
      )}
      {tab !== "Details" ? null : missionId === null || detailsThreadId === null ? (
        <ChannelDetails
          client={client}
          key={outpostId ?? "borderlands"}
          onOpenMission={onOpenMission}
          onOpenThread={onOpenErrand}
          onSection={onSection}
          outpostId={outpostId}
          section={section}
        />
      ) : (
        <QuestDetails
          client={client}
          key={`${missionId}:${detailsThreadId}`}
          missionId={missionId}
          onOpenMission={onOpenMission}
          onOpenThread={onOpenThreadInQuests}
          threadId={detailsThreadId}
        />
      )}
    </>
  );
}

/** One of the panel's views, kept mounted while another covers it. */
function Layer({ children, isShown }: { readonly children: ReactNode; readonly isShown: boolean }) {
  return (
    <View style={isShown ? local.shown : local.hidden}>
      <ShownScope isShown={isShown}>{children}</ShownScope>
    </View>
  );
}

const local = StyleSheet.create({
  hidden: { display: "none" },
  shown: { flex: 1 },
});
