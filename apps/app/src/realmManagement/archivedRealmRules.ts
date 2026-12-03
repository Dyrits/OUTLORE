// The Archive's Realms, their pure side (realm-workspaces, Deleting and archiving a Realm).

/** The archived Realms whose names contain the owner's search, ignoring case and surrounding search whitespace. */
export const matchingArchivedRealmsOf = <Archived extends { readonly name: string }>(
  realms: ReadonlyArray<Archived>,
  search: string,
): ReadonlyArray<Archived> => realms.filter((realm) => realm.name.toLowerCase().includes(search.trim().toLowerCase()));

/** Whether the erasure the owner was asked to confirm is still of this archive: a Realm archived anew is asked about anew. */
export const isErasureConfirmedFor = (askedArchivedAt: number | null, archivedAt: number | null) =>
  askedArchivedAt !== null && askedArchivedAt === archivedAt;
