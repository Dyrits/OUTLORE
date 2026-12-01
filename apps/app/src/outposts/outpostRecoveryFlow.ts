import type { RecoveryPicks } from "./outpostRecovery";

/** The recoverable flow state; only the save step permits a mutation. */
export type RecoveryFlow = {
  step: "choice" | "comparison" | "review" | "duplicate" | "wipe" | "restore" | "save" | "cancelled";
  picks: RecoveryPicks;
  shouldStartAfresh: boolean;
  hasConfirmedName: boolean;
};

/** Events at the confirmation boundary, independent of rendering and network timing. */
export type RecoveryEvent =
  | { _tag: "Choose"; shouldStartAfresh: boolean; hasDifferences: boolean }
  | { _tag: "Pick"; field: keyof RecoveryPicks; value: RecoveryPicks["name"] }
  | { _tag: "Continue" }
  | { _tag: "Review"; hasNameCollision: boolean; isWipeConfirmed: boolean }
  | { _tag: "ConfirmName" }
  | { _tag: "Retry"; hasProposal: boolean }
  | { _tag: "Cancel" };

/** Direct Archive restoration has no proposed appearance; folder reuse first asks which recovery the owner wants. */
export const initialRecoveryFlowOf = (hasProposal: boolean): RecoveryFlow => ({
  hasConfirmedName: false,
  picks: { name: "old" },
  shouldStartAfresh: false,
  step: hasProposal ? "choice" : "restore",
});

/** Keeps comparison, duplicate-name acknowledgement, and the final wipe in their agreed order. */
export const transitionRecovery = (state: RecoveryFlow, event: RecoveryEvent): RecoveryFlow => {
  if (state.step === "cancelled") return state;
  if (event._tag === "Retry") return initialRecoveryFlowOf(event.hasProposal);
  if (event._tag === "Cancel") return { ...state, step: "cancelled" };
  if (event._tag === "Choose")
    return {
      hasConfirmedName: false,
      picks: { name: event.shouldStartAfresh ? "proposed" : "old" },
      shouldStartAfresh: event.shouldStartAfresh,
      step: event.hasDifferences ? "comparison" : "review",
    };
  if (event._tag === "Pick")
    return {
      ...state,
      hasConfirmedName: false,
      picks: { ...state.picks, [event.field]: event.value },
    };
  if (event._tag === "Continue") return { ...state, step: "review" };
  if (event._tag === "ConfirmName") return { ...state, hasConfirmedName: true, step: "review" };
  return {
    ...state,
    step:
      event.hasNameCollision && !state.hasConfirmedName
        ? "duplicate"
        : state.shouldStartAfresh && !event.isWipeConfirmed
          ? "wipe"
          : "save",
  };
};

/** Recovery takes precedence over name acknowledgement; a matching archived folder is never a new outpost. */
export const creationStepOf = (checks: {
  hasArchivedOutpost: boolean;
  hasDuplicateName: boolean;
  shouldAllowDuplicateName: boolean;
}): "recover" | "duplicate" | "create" =>
  checks.hasArchivedOutpost
    ? "recover"
    : checks.hasDuplicateName && !checks.shouldAllowDuplicateName
      ? "duplicate"
      : "create";

/** The title shown for every recovery state, including transient and cancelled states. */
export const recoveryTitles = {
  cancelled: "Outpost recovery cancelled",
  choice: "This outpost is archived",
  comparison: "Choose the outpost's name",
  duplicate: "Use the same outpost name?",
  restore: "Restore outpost",
  review: "Preparing outpost recovery…",
  save: "Recovering outpost…",
  wipe: "Start this outpost afresh?",
} satisfies Record<RecoveryFlow["step"], string>;
