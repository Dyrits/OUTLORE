import type { MissionId, RealmId, RitualCompanion, RitualSchedule, RitualScope, WorkspaceId } from "@outlore/contracts";
import { realmPlacementOf } from "../realms";

/**
 * The request that makes a Ritual (CHG-0616): its outpost comes from the origin quest — whose outpost and folder it then
 * works in — or from the Outpost named by id, which no folder names, or from the folder chosen in the form. Nothing
 * runs until it is due or run by hand.
 */
export const createRequestOf = (form: {
  fallbacks: ReadonlyArray<RitualCompanion>;
  instruction: string;
  /** The quest the Ritual is scheduled from, which its outpost is taken from; null when there is none. */
  originMissionId: MissionId | null;
  /** The Outpost the form was opened from, by id, when it has no folder to name; null leaves the placement to the folder. */
  outpostId: WorkspaceId | null;
  primary: RitualCompanion;
  /** The Realm in view, which a Ritual with no origin quest and no Outpost belongs to; null leaves it to the host. */
  realmId: RealmId | null;
  /** The request's id, from `newRequestId`. */
  requestId: string;
  schedule: RitualSchedule;
  /** The owner's reviewed scope, as the form built it; empty when none was set. */
  scope: RitualScope;
  title: string;
  workspacePath: string | null;
}) => ({
  _tag: "CreateRitual" as const,
  fallbacks: form.fallbacks,
  instruction: form.instruction,
  // The origin quest names the outpost the Ritual lives in; a folder or Outpost chosen in the form is ignored with one.
  ...(form.originMissionId === null ? {} : { originMissionId: form.originMissionId }),
  // The Outpost named by id: its own Realm applies, so none is named with it.
  ...(form.originMissionId === null && form.outpostId !== null ? { outpostId: form.outpostId } : {}),
  primary: form.primary,
  ...realmPlacementOf(form.originMissionId === null && form.outpostId === null ? form.realmId : null),
  requestId: form.requestId,
  schedule: form.schedule,
  scope: form.scope,
  title: form.title,
  workspacePath: form.originMissionId === null ? form.workspacePath : null,
});
