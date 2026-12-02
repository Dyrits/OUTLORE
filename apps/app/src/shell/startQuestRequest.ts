import type { RealmId, Request, WorkspaceId } from "@outlore/contracts";

// The request that starts an empty quest from the app, placed in the Realm the owner has on show (ADR 0030).

type StartEmptyQuestRequest = Extract<Request, { readonly _tag: "StartEmptyQuest" }>;

/** The request for a new empty quest in an Outpost, or in the Borderlands of the Realm given, as an Outpost keeps its own. */
export const startQuestRequestOf = (outpostId: WorkspaceId | null, realmId: RealmId, requestId: string) =>
  ({
    _tag: "StartEmptyQuest",
    outpostId,
    ...(outpostId === null ? { realmId } : {}),
    requestId,
  }) satisfies StartEmptyQuestRequest;
