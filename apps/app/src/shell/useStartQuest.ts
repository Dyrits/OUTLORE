import type { MissionId, WorkspaceId } from "@outlore/contracts";
import { useRef, useState } from "react";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useEmptyQuestRequest } from "../realms";

/** Starts an empty quest in an Outpost, or in the active Realm's Borderlands, one request at a time. */
export function useStartQuest(client: ServiceClient, outpostId: WorkspaceId | null, onOpen: (id: MissionId) => void) {
  const emptyQuestRequest = useEmptyQuestRequest();
  const pending = useRef(false);
  const [isStarting, setStarting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const start = async () => {
    if (pending.current) return;
    pending.current = true;
    setStarting(true);
    setFailure(null);
    try {
      const quest = await client.request(emptyQuestRequest(outpostId));
      onOpen(quest.missionId);
    } catch (reason) {
      setFailure(messageOf(reason));
    } finally {
      pending.current = false;
      setStarting(false);
    }
  };
  return { failure, isStarting, start };
}
