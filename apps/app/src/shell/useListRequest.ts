import { useCallback, useEffect, useState } from "react";

/**
 * The pane asked to show its list tab, held only until that pane is drawn: it takes the ask as it draws, and a pane
 * closed and opened again later is not asked a second time.
 */
export function useListRequest(drawnPaneIds: ReadonlyArray<string>) {
  const [listRequest, setListRequest] = useState<{ readonly id: string } | null>(null);
  const isTaken = listRequest !== null && drawnPaneIds.includes(listRequest.id);
  // A pane's own effects run before this one, so it has taken the ask; a newer ask made meanwhile stays.
  useEffect(() => {
    if (isTaken) setListRequest((current) => (current === listRequest ? null : current));
  }, [isTaken, listRequest]);
  const openList = useCallback((paneId: string) => setListRequest({ id: paneId }), []);
  return { listRequest, openList };
}
