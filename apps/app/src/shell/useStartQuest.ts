import type { MissionId, WorkspaceId } from "@outlore/contracts";
import { useRef, useState } from "react";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useEmptyQuestRequest, useOpenInStartingRealm } from "../realms";

/** Starts an empty quest in an Outpost, or in the active Realm's Borderlands, one request at a time. */
export function useStartQuest(
  client: ServiceClient,
  outpostId: WorkspaceId | null,
  onOpen: (id: MissionId) => void,
  /** Hears of a refused start, for a caller whose place to show the refusal is closed by then. */
  onRefused: (() => void) | null = null,
) {
  const emptyQuestRequest = useEmptyQuestRequest();
  const openInStartingRealm = useOpenInStartingRealm();
  const pending = useRef(false);
  const [isStarting, setStarting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const start = async () => {
    if (pending.current) return;
    pending.current = true;
    setStarting(true);
    setFailure(null);
    try {
      await openInStartingRealm(
        client.request(emptyQuestRequest(outpostId)),
        (quest) => onOpen(quest.missionId),
        // A refusal belongs to the Realm it was asked in, and another Realm chosen meanwhile keeps what it shows.
        (reason) => {
          setFailure(messageOf(reason));
          onRefused?.();
        },
      );
    } finally {
      pending.current = false;
      setStarting(false);
    }
  };
  return { dismissFailure: () => setFailure(null), failure, isStarting, start };
}
