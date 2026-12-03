import type { RealmDeletePreview } from "@outlore/contracts";
import { messageOf, RequestFailed } from "../foundation/client";
import { isEmptyRealmPreview } from "./realmSettingsRules";

/** The host calls a Realm's deletion makes: reading what the Realm holds, and deleting it while it holds that. */
export type RealmDeletionHost = {
  readonly preview: () => Promise<RealmDeletePreview>;
  readonly remove: (counts: RealmDeletePreview) => Promise<unknown>;
};

/** What the owner is left to review of a Realm that was not deleted. */
export type RealmDeletionReview = {
  /** The counts to confirm, or null when they could not be read, so that nothing stale can be confirmed. */
  readonly counts: RealmDeletePreview | null;
  /** The refusal to show with them, or null for a first warning. */
  readonly notice: string | null;
};

/**
 * Deletes a Realm naming the counts the owner saw (realm-workspaces, Realms) and answers null; when it holds something else by now, deletes nothing and answers the fresh counts to review with the host's refusal.
 */
export const confirmRealmDeletion = async (
  host: RealmDeletionHost,
  confirmed: RealmDeletePreview,
): Promise<RealmDeletionReview | null> => {
  try {
    await host.remove(confirmed);
    return null;
  } catch (reason) {
    if (!(reason instanceof RequestFailed) || reason.error.kind !== "StaleVersion") throw reason;
    try {
      return { counts: await host.preview(), notice: reason.message };
    } catch (failure) {
      return { counts: null, notice: `${reason.message} What it holds now could not be read: ${messageOf(failure)}` };
    }
  }
};

/**
 * Starts deleting a Realm (realm-workspaces, Realms): one that holds nothing is deleted at once and answers null unless it gained content meanwhile, and one that holds anything is left alone and answers the counts the owner confirms.
 */
export const startRealmDeletion = async (host: RealmDeletionHost): Promise<RealmDeletionReview | null> => {
  const preview = await host.preview();
  return isEmptyRealmPreview(preview) ? confirmRealmDeletion(host, preview) : { counts: preview, notice: null };
};
