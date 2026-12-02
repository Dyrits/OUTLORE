import type { RealmDeletePreview } from "@outlore/contracts";
import { isEmptyRealmPreview } from "./realmSettingsRules";

/**
 * Starts deleting a Realm (realm-workspaces, Realms): one that holds nothing is deleted at once and answers null, and one that holds anything is left alone and answers the counts the owner confirms.
 */
export const startRealmDeletion = async (host: {
  readonly preview: () => Promise<RealmDeletePreview>;
  readonly remove: () => Promise<unknown>;
}): Promise<RealmDeletePreview | null> => {
  const preview = await host.preview();
  if (!isEmptyRealmPreview(preview)) return preview;
  await host.remove();
  return null;
};
