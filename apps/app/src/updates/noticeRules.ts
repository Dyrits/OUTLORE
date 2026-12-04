import { releasesPageUrl } from "@outlore/contracts";
import type { AppUpdatesBridge, UpdateState } from "../foundation/updateState";
import type { UpdateQuestion } from "./updateModal";

/** What the owner has closed: the release put off with **Later**, and the failure already read. */
export type Dismissals = { readonly failure: string | null; readonly version: string | null };

/** A failed look for a release, or a failed download or install, as the phone's top bar offers it. */
export type UpdateFailureNotice = {
  /** Tells this failure from the next one: closing it hides it until another look fails. */
  readonly key: string;
  readonly message: string;
  readonly pageUrl: string;
};

/** A failed update of the phone's app written out beside a host's refusal, which has room for the whole reason. */
export type MismatchFailure = { readonly message: string; readonly pageUrl: string | null };

/** What the top bar shows about the app's own updates; every part is null when there is nothing to show. */
export type UpdateNoticeView = {
  readonly failure: UpdateFailureNotice | null;
  readonly mismatch: MismatchFailure | null;
  readonly offer: {
    /** Why the last look for a newer release than the waiting one failed, as its own key; null when it did not. */
    readonly failureKey: string | null;
    readonly update: UpdateQuestion;
  } | null;
};

const nothing: UpdateNoticeView = { failure: null, mismatch: null, offer: null };

const failureKeyOf = (state: UpdateState, message: string) => `${state.lastCheckedAt ?? ""} ${message}`;

/**
 * Chooses what the top bar shows (app-updates). A downloaded release, or on the phone's mobile data one that waits, is
 * offered until the owner puts it off. On the phone a failed check or download shows too, since nothing else there
 * says it outside the Updates section; beside a waiting update it marks that update's own notice.
 */
export const updateNoticeOf = ({
  dismissed,
  hasReleaseMismatch,
  platform,
  state,
}: {
  dismissed: Dismissals;
  /** Whether the notice stands where a host refuses the app for running another release. */
  hasReleaseMismatch: boolean;
  platform: AppUpdatesBridge["platform"];
  state: UpdateState;
}): UpdateNoticeView => {
  const { status } = state;
  const isPhone = platform === "android";
  // Only the phone is offered its own update beside a host's refusal; the desktop's updates stay in its top bar.
  if (hasReleaseMismatch && !isPhone) return nothing;
  if (status._tag === "Failed") {
    if (!isPhone) return nothing;
    // Beside a host's refusal the reason is written out in full, and stays: it is why the app cannot be updated.
    if (hasReleaseMismatch) return { ...nothing, mismatch: { message: status.message, pageUrl: status.pageUrl } };
    const key = failureKeyOf(state, status.message);
    if (dismissed.failure === key) return nothing;
    return { ...nothing, failure: { key, message: status.message, pageUrl: status.pageUrl ?? releasesPageUrl } };
  }
  if (status._tag !== "Ready" && (status._tag !== "Available" || !state.isEnabled)) return nothing;
  const failureKey =
    isPhone && status._tag === "Ready" && status.newerFailure !== null
      ? failureKeyOf(state, status.newerFailure)
      : null;
  const hasUnreadFailure = failureKey !== null && dismissed.failure !== failureKey;
  if (!hasReleaseMismatch && dismissed.version === status.version && !hasUnreadFailure) return nothing;
  return { ...nothing, offer: { failureKey, update: status } };
};
