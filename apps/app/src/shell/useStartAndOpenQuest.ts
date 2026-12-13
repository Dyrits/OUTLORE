import type { MissionId, RealmId, WorkspaceId } from "@outlore/contracts";
import { useRef, useState } from "react";
import type { ServiceClient } from "../foundation/client";
import { useOpenInStartingRealm, useStartEmptyQuest } from "../realms";

/** What becomes of a start: where the new quest opens, and who hears that the host refused it. */
export type QuestStart = {
  readonly open: (missionId: MissionId) => void;
  /** Hears a refusal while the Realm it was asked in is in view; left out, the start rejects with it. */
  readonly refuse?: (reason: unknown) => void;
  /** The Realm a Borderlands quest goes to; left out, the active one. */
  readonly realmId?: RealmId;
};

// A start asked while one is on its way starts nothing more, and is answered when that one is, so a caller that reads
// an answer as success does not do so early.
/** Starts an empty quest and opens it, one at a time. */
export function useStartAndOpenQuest(client: ServiceClient) {
  const startEmptyQuest = useStartEmptyQuest(client);
  const openInStartingRealm = useOpenInStartingRealm();
  const pending = useRef<Promise<void> | null>(null);
  const [isStarting, setStarting] = useState(false);
  const startNow = async (outpostId: WorkspaceId | null, { open, realmId, refuse }: QuestStart) => {
    setStarting(true);
    await openInStartingRealm(startEmptyQuest(outpostId, realmId), (quest) => open(quest.missionId), refuse);
  };
  const startAndOpen = (outpostId: WorkspaceId | null, start: QuestStart) => {
    if (pending.current !== null) return pending.current;
    // Chaining cleanup after assignment ensures even a synchronous throw inside startNow clears pending.current.
    const run = startNow(outpostId, start).finally(() => {
      pending.current = null;
      setStarting(false);
    });
    pending.current = run;
    return run;
  };
  return { isStarting, startAndOpen };
}
