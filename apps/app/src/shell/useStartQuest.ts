import type { MissionId, WorkspaceId } from "@outlore/contracts";
import { useRef, useState } from "react";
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
  // Set by a dismissal and cleared by the next ask: a refusal that arrives in between is old news.
  const isDismissed = useRef(false);
  const dismissFailure = () => {
    isDismissed.current = true;
    setFailure(null);
  };
  const start = () => {
    isDismissed.current = false;
    setFailure(null);
    return startAndOpen(outpostId, {
      open: onOpen,
      // A refusal belongs to the Realm it was asked in, and another Realm chosen meanwhile keeps what it shows.
      refuse: (reason) => {
        if (isDismissed.current) return;
        setFailure(messageOf(reason));
        onRefused?.();
      },
    });
  };
  return { dismissFailure, failure, isStarting, start };
}
