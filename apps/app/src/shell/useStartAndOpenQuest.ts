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

/** Starts an empty quest and opens it, one at a time: a start asked while one is on its way is dropped. */
export function useStartAndOpenQuest(client: ServiceClient) {
  const startEmptyQuest = useStartEmptyQuest(client);
  const openInStartingRealm = useOpenInStartingRealm();
  const pending = useRef(false);
  const [isStarting, setStarting] = useState(false);
  const startAndOpen = async (outpostId: WorkspaceId | null, { open, realmId, refuse }: QuestStart) => {
    if (pending.current) return;
    pending.current = true;
    setStarting(true);
    try {
      await openInStartingRealm(startEmptyQuest(outpostId, realmId), (quest) => open(quest.missionId), refuse);
    } finally {
      pending.current = false;
      setStarting(false);
    }
  };
  return { isStarting, startAndOpen };
}
