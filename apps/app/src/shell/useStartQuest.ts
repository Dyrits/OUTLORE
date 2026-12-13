import type { MissionId, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStartAndOpenQuest } from "./useStartAndOpenQuest";

/** Starts an empty quest in an Outpost, or in the active Realm's Borderlands, and keeps the host's refusal to show. */
export function useStartQuest(
  client: ServiceClient,
  outpostId: WorkspaceId | null,
  onOpen: (id: MissionId) => void,
  /** Hears of a refused start, for a caller whose place to show the refusal is closed by then. */
  onRefused: (() => void) | null = null,
) {
  const { isStarting, startAndOpen } = useStartAndOpenQuest(client);
  const [failure, setFailure] = useState<string | null>(null);
  const start = () => {
    setFailure(null);
    return startAndOpen(outpostId, {
      open: onOpen,
      // A refusal belongs to the Realm it was asked in, and another Realm chosen meanwhile keeps what it shows.
      refuse: (reason) => {
        setFailure(messageOf(reason));
        onRefused?.();
      },
    });
  };
  return { dismissFailure: () => setFailure(null), failure, isStarting, start };
}
