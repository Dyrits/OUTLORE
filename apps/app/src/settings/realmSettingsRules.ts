import type { RealmDeletePreview, RealmId } from "@outlore/contracts";

// The Realm settings' pure side (realm-workspaces, Realms): what reordering the Crests sends, and what the delete warning says from the service's exact counts.

/** The ids of the Realms after the one at `from` moved to `to`, kept as they were when either place is outside the list. */
export const movedRealmIdsOf = (realmIds: ReadonlyArray<RealmId>, from: number, to: number): ReadonlyArray<RealmId> => {
  const isOutside = (position: number) => position < 0 || position >= realmIds.length;
  if (isOutside(from) || isOutside(to)) return realmIds;
  const rest = realmIds.filter((_, position) => position !== from);
  return [...rest.slice(0, to), ...realmIds.slice(from, from + 1), ...rest.slice(to)];
};

/** Whether a delete preview describes a Realm that holds nothing at all. */
export const isEmptyRealmPreview = (preview: RealmDeletePreview): boolean =>
  preview.outpostCount + preview.questCount + preview.loreCount + preview.borderlandsMessageCount === 0;

/** One count in the warning's words, such as "3 lore entries". */
const countedOf = (count: number, noun: string) => {
  if (count === 1) return `${count} ${noun}`;
  const plural = noun.endsWith("y") ? `${noun.slice(0, -1)}ies` : `${noun}s`;
  return `${count} ${plural}`;
};

/** The label of the button that confirms a delete: a Realm emptied since its warning has nothing to archive. */
export const realmDeleteConfirmLabelOf = (preview: RealmDeletePreview): string =>
  isEmptyRealmPreview(preview) ? "Delete" : "Delete and archive";

/** What confirming a Realm's deletion does, in the words of the service's exact counts. */
export const realmDeleteWarningOf = (preview: RealmDeletePreview, name: string): string => {
  if (isEmptyRealmPreview(preview))
    return `"${name}" holds nothing now. Deleting it removes it at once, with nothing to restore.`;
  const parts = [
    countedOf(preview.outpostCount, "Outpost"),
    countedOf(preview.questCount, "quest"),
    countedOf(preview.loreCount, "lore entry"),
    ...(preview.borderlandsMessageCount > 0 ? [countedOf(preview.borderlandsMessageCount, "Borderlands message")] : []),
  ];
  const counts = parts.join(", ");
  return `"${name}" holds ${counts} (Rituals and archived ones included). Deleting it archives the Realm whole with its Outposts and quests, so it can be restored from the Archive; erasing it for good is a second step there.`;
};
