import type { MissionId } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { useOwnerAction } from "../foundation/useOwnerAction";

/** Sends a quest's new title, once while it is on its way, and says why it was refused; `onDone` follows a rename. */
export function useRenameQuest(client: ServiceClient, missionId: MissionId, onDone: () => void) {
  const { error, isPending, run } = useOwnerAction();
  const save = (title: string) => {
    void run(() => client.request({ _tag: "RenameMission", missionId, title })).then(
      (outcome) => outcome._tag === "Done" && onDone(),
    );
  };
  return { error, isPending, save };
}
