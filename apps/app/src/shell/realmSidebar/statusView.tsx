import type { MissionId, MissionState, RealmId, ThreadId } from "@outlore/contracts";
import { useState } from "react";
import type { ServiceClient } from "../../foundation/client";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { PanelList } from "../panelList";
import { defaultStatusChoices } from "../panelList/statusChoices";
import { panelRowOfStatusRow } from "./statusViewRules";

/** Props for the wide sidebar's Status view (task 23). */
export type StatusViewProps = {
  readonly activeThreadId: ThreadId | null;
  readonly client: ServiceClient;
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onOpenQuest: (missionId: MissionId) => void;
  readonly realmId: RealmId;
};

/**
 * Lists the Realm's quests and errands grouped by status using `PanelList` (`sidebar` choices), requesting only the
 * statuses currently shown so Archived rows are read on demand.
 */
export function StatusView({ activeThreadId, client, onOpenErrand, onOpenQuest, realmId }: StatusViewProps) {
  const [shownStatuses, setShownStatuses] = useState<ReadonlyArray<MissionState>>(defaultStatusChoices.shown);
  const { data: rows } = useServiceQuery(
    client,
    shownStatuses.length === 0 ? null : { _tag: "ReadStatusRows", realmId, statuses: [...shownStatuses] },
  );
  const statusRows = rows ?? [];
  const byThreadId = new Map(statusRows.map((row) => [row.threadId as string, row]));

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
      selectedId={activeThreadId}
    />
  );
}
