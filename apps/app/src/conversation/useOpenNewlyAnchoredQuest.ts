import type { MissionId, ThreadId } from "@outlore/contracts";
import { useEffect, useRef } from "react";
import { findNewlyAnchoredQuest } from "./replyLineLabels";

type Anchors = Parameters<typeof findNewlyAnchoredQuest>[0];

/** Opens a quest as the outpost channel's Companion hangs a new one directly under a message; only in such a channel. */
export function useOpenNewlyAnchoredQuest(
  anchors: Anchors,
  isWatching: boolean,
  onOpenMission: (id: MissionId) => void,
) {
  const seenAnchors = useRef<Set<ThreadId> | null>(null);
  useEffect(() => {
    if (!isWatching) return;
    if (seenAnchors.current === null) {
      seenAnchors.current = new Set(anchors.map((anchor) => anchor.threadId));
      return;
    }
    const opened = findNewlyAnchoredQuest(anchors, seenAnchors.current);
    for (const anchor of anchors) seenAnchors.current.add(anchor.threadId);
    if (opened !== null) onOpenMission(opened.missionId);
  }, [anchors, isWatching, onOpenMission]);
}
