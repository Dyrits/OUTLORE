import { outpostSlugOf, type WorkspaceChoice } from "@outlore/contracts";
import { useState } from "react";
import { messageOf, type ServiceClient } from "../foundation/client";
import { allMissions } from "../foundation/queries";
import { hasOutpostNameCollision } from "./outpostLabels";

/** What became of a rename: done, nothing to do, waiting on a yes to a name another Outpost holds, or not taken. */
export type RenameOutcome = "Duplicate" | "Failed" | "Renamed" | "Skipped" | "Unchanged";

/** Whether an outcome leaves nothing for a dialog to stay open for. */
export const isRenameSettled = (outcome: RenameOutcome) => outcome === "Renamed" || outcome === "Unchanged";

/** Why a save goes no further, or null where it goes to the host. Busy comes first, so typing the old name back while a rename is on its way does not settle it. */
export const renameStopOf = (name: string, current: string, isBusy: boolean): RenameOutcome | null => {
  if (isBusy || name === "") return "Skipped";
  return name === current ? "Unchanged" : null;
};

/** Renames an Outpost, asking before it takes another active Outpost's name, and keeps the host's refusal to show. */
export function useRenameOutpost(client: ServiceClient, outpost: Pick<WorkspaceChoice, "id" | "name">) {
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (typed: string, shouldAllowDuplicateName = false): Promise<RenameOutcome> => {
    const name = outpostSlugOf(typed);
    const stop = renameStopOf(name, outpost.name, isBusy);
    if (stop !== null) return stop;
    setBusy(true);
    try {
      const active = await client.request(allMissions);
      if (!shouldAllowDuplicateName && hasOutpostNameCollision(name, active.workspaces, outpost.id)) {
        setDuplicate(name);
        return "Duplicate";
      }
      await client.request({
        _tag: "RenameOutpost",
        allowDuplicateName: shouldAllowDuplicateName,
        name,
        workspaceId: outpost.id,
      });
      setError(null);
      setDuplicate(null);
      return "Renamed";
    } catch (reason) {
      setDuplicate(null);
      setError(messageOf(reason));
      return "Failed";
    } finally {
      setBusy(false);
    }
  };
  return { dismissDuplicate: () => setDuplicate(null), duplicate, error, isBusy, save };
}
