import { type MissionId, type ThreadId, WorkspaceId } from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { ServiceClient } from "../../foundation/client";
import { ChannelQuests } from "../channelQuests";
import { ShownScope } from "../shownScope";
import { BackButton } from "./backButton";
import { ChannelSection } from "./channelSection";
import { ErrandPane } from "./errandPane";
import type { PanelTab } from "./panelTabs";
import { QuestDetails } from "./questDetails";
import { QuestPane } from "./questPane";
import { QuestTab } from "./questTab";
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
  readonly onShowList: () => void;
  readonly outpostId: string | null;
  readonly tab: PanelTab;
  /** The tabs the panel holds now. */
  readonly tabs: ReadonlyArray<PanelTab>;
  readonly topThreadId: ThreadId | null;
  readonly view: PanelView;
};

/**
 * What the panel shows under its tabs. The open quest's conversation and its open errand stay mounted under the other
 * tabs and under one another, so what was typed or attached, and where the owner had scrolled, are there on the way back.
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
  onShowList,
  outpostId,
  tab,
  tabs,
  topThreadId,
  view,
}: PanelBodyProps) {
  const isQuests = tab === "Quests";
  const detailsThreadId = errandThreadId ?? topThreadId;
  // The tabs opened since the panel was mounted: each stays, hidden, under the others.
  const [seen, setSeen] = useState<ReadonlyArray<PanelTab>>([]);
  if (!isQuests && !seen.includes(tab)) setSeen([...seen, tab]);
  const contentOf = (name: PanelTab): ReactNode => {
    if (name === "Rituals" || name === "History" || name === "Outpost")
      return (
        <ChannelSection
          client={client}
          key={outpostId ?? "borderlands"}
          name={name}
          onOpenMission={onOpenMission}
          onOpenThread={onOpenErrand}
          outpostId={outpostId}
        />
      );
    if (missionId === null || detailsThreadId === null) return null;
    if (name === "Details")
      return (
        <QuestDetails
          client={client}
          key={`${missionId}:${detailsThreadId}`}
          missionId={missionId}
          onOpenMission={onOpenMission}
          onOpenThread={onOpenThreadInQuests}
          threadId={detailsThreadId}
        />
      );
    if (name === "Journal" || name === "Lore")
      return (
        <QuestTab
          client={client}
          key={name === "Journal" ? missionId : `${missionId}:${detailsThreadId}`}
          missionId={missionId}
          name={name}
          threadId={detailsThreadId}
        />
      );
    return null;
  };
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
      {seen
        .filter((each) => tabs.includes(each))
        .map((each) => (
          <Layer isShown={tab === each} key={each}>
            {contentOf(each)}
          </Layer>
        ))}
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
