import type { RealmId, Request } from "@outlore/contracts";

type ListRequest = Extract<Request, { readonly _tag: "ListIntel" }>;

/** The request behind a lore list: all lore is the active Realm's, while a thread's or an Outpost's keeps its own reach. */
export const loreListRequestOf = ({
  realmId,
  ...filters
}: Omit<ListRequest, "_tag" | "realmId"> & { readonly realmId: RealmId }): ListRequest => ({
  _tag: "ListIntel",
  ...filters,
  ...(filters.threadId === null && (filters.workspaceId ?? null) === null ? { realmId } : {}),
});
