import type { EndingPreview, MissionEnding, MissionSummary } from "@outlore/contracts";
import { useContext, useState } from "react";
import { ArchiveNavigation } from "./archiveNavigation";
import type { ServiceClient } from "./client";
import { useOwnerAction } from "./useOwnerAction";

type EndingStep =
  | { readonly _tag: "Confirm"; readonly ending: MissionEnding; readonly preview: EndingPreview }
  | { readonly _tag: "Finished" };

/**
 * Marks a mission done (Fulfilled) or archives it; when threads are still at work, one confirmation names them first
 * (mission-tracking, Ending a mission). Archiving goes to the quest's parent view unless `shouldLeave` is false, as for a
 * quest archived from the sidebar while another view is open. The window leaves only a quest it still shows, so this is
 * said from the request itself: the row or pane that asked can be gone before the host answers.
 */
export function useEnding(client: ServiceClient, mission: MissionSummary, shouldLeave = true) {
  const navigation = useContext(ArchiveNavigation);
  const [pending, setPending] = useState<{ ending: MissionEnding; preview: EndingPreview } | null>(null);
  const action = useOwnerAction();
  const run = (work: () => Promise<unknown>) => {
    void action.run(work).then((outcome) => {
      if (outcome._tag === "Failed") setPending(null);
    });
  };
  const runStep = (work: () => Promise<EndingStep>) => {
    void action.run(work).then((outcome) => {
      if (outcome._tag === "Failed") {
        setPending(null);
        return;
      }
      if (outcome._tag !== "Done") return;
      if (outcome.value._tag === "Confirm") {
        setPending({ ending: outcome.value.ending, preview: outcome.value.preview });
        return;
      }
      setPending(null);
    });
  };
  const endNow = async (ending: MissionEnding, preview: EndingPreview): Promise<EndingStep> => {
    const parent = await client.request({
      _tag: "EndMission",
      ending,
      missionId: mission.id,
      snapshot: preview.snapshot,
    });
    if (ending === "Archived" && shouldLeave) navigation.quest(parent, mission.id);
    return { _tag: "Finished" };
  };
  const start = (ending: MissionEnding) =>
    runStep(async () => {
      const preview = await client.request({ _tag: "PreviewEnding", ending, missionId: mission.id });
      return preview.question === null ? endNow(ending, preview) : { _tag: "Confirm", ending, preview };
    });
  const confirm = () => {
    if (pending !== null) runStep(() => endNow(pending.ending, pending.preview));
  };
  return {
    cancel: () => setPending(null),
    confirm,
    error: action.error,
    isBusy: action.isPending,
    pending,
    run,
    start,
  };
}
