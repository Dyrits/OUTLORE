import type { MissionId, ThreadId } from "@outlore/contracts";
import type { ServiceClient } from "../../foundation/client";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { JournalScreen } from "../../lore/journal";
import { LoreScreen } from "../../lore/lore";

/** The open quest's Journal, or the Lore in the scope of the thread on show, as a tab of the panel. */
export function QuestTab({
  client,
  missionId,
  name,
  threadId,
}: {
  readonly client: ServiceClient;
  readonly missionId: MissionId;
  readonly name: "Journal" | "Lore";
  readonly threadId: ThreadId;
}) {
  const { data } = useServiceQuery(client, { _tag: "ReadMission", missionId, threadId });
  const detail = data !== null && data.thread.id === threadId ? data : null;
  if (name === "Journal")
    return <JournalScreen client={client} missionId={missionId} title={detail?.mission.title ?? ""} />;
  return <LoreScreen client={client} threadId={threadId} title={`Lore · ${detail?.thread.title ?? ""}`} />;
}
