import type { RealmId, Request } from "@outlore/contracts";

type ListRequest = Extract<Request, { readonly _tag: "ListIntel" }>;
type SaveRequest = Extract<Request, { readonly _tag: "SaveIntel" }>;

/** The request behind a lore list: all lore is the active Realm's, while a thread's or an Outpost's keeps its own reach. */
export const loreListRequestOf = ({
  realmId,
  ...filters
}: Omit<ListRequest, "_tag" | "realmId"> & { readonly realmId: RealmId }): ListRequest => ({
  _tag: "ListIntel",
  ...filters,
  ...(filters.threadId === null && (filters.workspaceId ?? null) === null ? { realmId } : {}),
});

/**
 * The request that saves lore the owner wrote: the unanswered one again when it says the same, so that a save the host
 * already made is answered rather than made twice, else a new one under its own identifier.
 */
export const loreSaveRequestOf = (
  unanswered: SaveRequest | null,
  { kind, realmId, text }: Pick<SaveRequest, "kind" | "realmId" | "text">,
  newId: () => string,
): SaveRequest =>
  unanswered !== null && unanswered.kind === kind && unanswered.realmId === realmId && unanswered.text === text
    ? unanswered
    : { _tag: "SaveIntel", kind, realmId, requestId: newId(), text };

/**
 * The composer open once a save is confirmed: closed when it is the one that made the save, else as it was. Each time
 * the composer opens it is a new lifetime, so an answer that arrives after it was closed and opened again (with a new
 * draft in it) does not close that one.
 */
export const composerAfterSaveOf = (open: number | null, saved: number): number | null =>
  open === saved ? null : open;
