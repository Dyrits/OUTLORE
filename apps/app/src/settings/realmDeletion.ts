import type { RealmDeletePreview } from "@outlore/contracts";
import { RequestFailed } from "../foundation/client";
import { isEmptyRealmPreview } from "./realmSettingsRules";

/**
 * Starts deleting a Realm (realm-workspaces, Realms): one that holds nothing is deleted at once (naming the counts it saw) and answers null, and one that holds anything is left alone and answers the counts the owner confirms.
 */
export const startRealmDeletion = async (host: {
  readonly preview: () => Promise<RealmDeletePreview>;
  readonly remove: (counts: RealmDeletePreview) => Promise<unknown>;
}): Promise<RealmDeletePreview | null> => {
  const preview = await host.preview();
  if (!isEmptyRealmPreview(preview)) return preview;
  await host.remove(preview);
  return null;
};

/**
 * Deletes a Realm naming the counts the owner confirmed (realm-workspaces, Realms) and answers null; when it holds something else by now, deletes nothing and answers the fresh counts to review with the host's refusal.
 */
export const confirmRealmDeletion = async (
  host: {
    readonly preview: () => Promise<RealmDeletePreview>;
    readonly remove: (counts: RealmDeletePreview) => Promise<unknown>;
  },
  confirmed: RealmDeletePreview,
): Promise<{ readonly counts: RealmDeletePreview; readonly notice: string } | null> => {
  try {
    await host.remove(confirmed);
    return null;
  } catch (reason) {
    if (!(reason instanceof RequestFailed) || reason.error.kind !== "StaleVersion") throw reason;
    return { counts: await host.preview(), notice: reason.message };
  }
};
