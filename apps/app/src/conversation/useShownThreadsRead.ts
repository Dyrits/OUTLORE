import type { ThreadId } from "@outlore/contracts";
import { useEffect } from "react";
import type { ServiceClient } from "../foundation/client";
import { useIsSurfaceShown } from "../foundation/shellContext";

/**
 * Marks the visible conversations read, again whenever the surface's conversation data changes. Nothing is read while
 * the surface itself is off screen, whatever its caller shows.
 */
export function useShownThreadsRead(
  client: ServiceClient,
  threadIds: ReadonlyArray<ThreadId> | ReadonlySet<ThreadId>,
  isVisible: boolean,
  revision: unknown = null,
) {
  const shown = [...threadIds].join("\0");
  const isSurfaceShown = useIsSurfaceShown();
  // biome-ignore lint/correctness/useExhaustiveDependencies: shown tracks the set; revision tracks updates within it.
  useEffect(() => {
    if (!isVisible || !isSurfaceShown) return;
    for (const id of threadIds) client.request({ _tag: "MarkThreadRead", threadId: id }).catch(() => {});
  }, [client, isVisible, isSurfaceShown, shown, revision]);
}
