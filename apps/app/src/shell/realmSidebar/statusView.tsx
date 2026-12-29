import type { MissionId, MissionState, MissionSummary, RealmId, StatusRow, ThreadId } from "@outlore/contracts";
import { useState } from "react";
import type { ServiceClient } from "../../foundation/client";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { defaultStatusChoices, PanelList } from "../panelList";
import { QuestContextMenu } from "../questContextMenu";
import { panelRowOfStatusRow, selectedStatusRowIdOf } from "./statusViewRules";

/** Props for the wide sidebar's Status view (task 23). */
export type StatusViewProps = {
  readonly activeMissionId: MissionId | null;
  readonly activeThreadId: ThreadId | null;
  readonly client: ServiceClient;
  /** The Realm's quests, for a quest row's secondary-click menu. */
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onOpenQuest: (missionId: MissionId) => void;
  readonly realmId: RealmId;
};

/**
 * Lists the Realm's quests and errands grouped by status using `PanelList` (`sidebar` choices), requesting only the
 * statuses currently shown so Archived rows are read on demand.
 */
export function StatusView({
  activeMissionId,
  activeThreadId,
  client,
  missions,
  onOpenErrand,
  onOpenQuest,
  realmId,
}: StatusViewProps) {
  const [shownStatuses, setShownStatuses] = useState<ReadonlyArray<MissionState>>(defaultStatusChoices.shown);
  const { data: rows } = useServiceQuery(
    client,
    shownStatuses.length === 0 ? null : { _tag: "ReadStatusRows", realmId, statuses: [...shownStatuses] },
  );
  const statusRows = rows ?? [];
  const byThreadId = new Map<string, StatusRow>(statusRows.map((row) => [row.threadId, row]));

  return (
    <PanelList
      emptyText="Nothing here yet."
      listName="sidebar"
      onOpen={(id) => {
        const row = byThreadId.get(id);
        if (row === undefined) return;
        if (row.isErrand) onOpenErrand(row.missionId, row.threadId);
        else onOpenQuest(row.missionId);
      }}
      onShownChange={setShownStatuses}
      rows={statusRows.map(panelRowOfStatusRow)}
      selectedId={selectedStatusRowIdOf(statusRows, activeMissionId, activeThreadId)}
      wrapRow={(id, element) => {
        // An errand's row and an archived quest's have no menu.
        const row = byThreadId.get(id);
        const quest = row?.isErrand === false ? missions.find((mission) => mission.id === row.missionId) : undefined;
        if (quest === undefined) return element;
        return (
          <QuestContextMenu
            client={client}
            isShown={activeMissionId === quest.id}
            onOpen={() => onOpenQuest(quest.id)}
            quest={quest}
          >
            {element}
          </QuestContextMenu>
        );
      }}
    />
  );
}
