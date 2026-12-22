import { useContext, useEffect, useState } from "react";
import { ConnectedClientContext } from "../foundation/hostContext";
import { restartWarningOf } from "../foundation/updateText";

/**
 * The words before Restart and update, with how many turns it stops, asked once of the host the window shows. Only
 * the desktop window on its own computer offers that button, so that host is the one that restarts. Drawn inside a Text.
 */
export function RestartWarning({ version }: { readonly version: string }) {
  const client = useContext(ConnectedClientContext);
  const [runningTurnCount, setRunningTurnCount] = useState<number | null>(null);
  useEffect(() => {
    if (client === null) return;
    let isCurrent = true;
    // A host that cannot be asked leaves the plain warning.
    client.request({ _tag: "ReadHostUpdate" }).then(
      (update) => isCurrent && setRunningTurnCount(update.runningTurnCount ?? null),
      () => {},
    );
    return () => {
      isCurrent = false;
    };
  }, [client]);
  return restartWarningOf(version, runningTurnCount);
}
