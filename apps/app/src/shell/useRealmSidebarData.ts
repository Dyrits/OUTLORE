import type { GuildmasterPlace, Question, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { messageOf, type ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealmListing, useRealms } from "../realms";
import { unreadCountOf } from "./chronicleFeed";
import { emptyActivity, pinOutpostRequestOf } from "./realmSidebar";

/** Whether the host's global Chronicler conversation currently has an open question waiting on the owner. */
export const hasChroniclerAttentionOf = (
  globalChronicler: Pick<GuildmasterPlace, "threadId"> | null,
  openQuestions: ReadonlyArray<Pick<Question, "threadId">> | null,
): boolean =>
  globalChronicler !== null &&
  (openQuestions ?? []).some((question) => question.threadId === globalChronicler.threadId);

/** What one Realm's sidebar holds and asks, shared by the wide sidebar and the phone's side menu, held until `isActive` puts it on show. */
export function useRealmSidebarData(client: ServiceClient, isActive: boolean, mode: "wide" | "narrow" = "wide") {
  const { activeRealm, activeRealmId, isUnreachable, realms, switchRealm } = useRealms();
  const isWide = isActive && mode === "wide";
  const isNarrow = isActive && mode === "narrow";
  const { data } = useRealmListing(client, isActive ? listedMissions : null);
  const { data: activityAnswer } = useServiceQuery(
    client,
    isNarrow ? { _tag: "ReadRealmActivity", realmId: activeRealmId } : null,
  );
  const { data: chronicle } = useServiceQuery(
    client,
    isNarrow ? { _tag: "ReadChronicle", realmId: activeRealmId } : null,
  );
  const { data: inbox } = useServiceQuery(client, isWide ? { _tag: "ReadInbox", realmId: activeRealmId } : null);
  const { data: openQuestions } = useServiceQuery(client, isWide ? { _tag: "ListOpenQuestions" } : null);
  const { data: globalChronicler } = useServiceQuery(client, isWide ? { _tag: "ReadGuildmaster" } : null);
  const hasChroniclerAttention = hasChroniclerAttentionOf(globalChronicler, openQuestions);
  // A refusal of a start, pin, or reorder shows above the bottom bar, where the owner's eye is.
  const [failure, setFailure] = useState<string | null>(null);
  const tryRequest = (request: Promise<unknown>) => {
    setFailure(null);
    request.catch((reason) => setFailure(messageOf(reason)));
  };
  return {
    activeRealm,
    activity: activityAnswer ?? emptyActivity,
    chronicleAttentionCount: unreadCountOf(chronicle ?? []),
    failure,
    hasChroniclerAttention,
    inboxCount: inbox?.rows.length ?? 0,
    isUnreachable,
    missions: data?.missions ?? [],
    outposts: data?.workspaces ?? [],
    /** Pins or unpins an Outpost on the host, holding a refusal for the sidebar to show. */
    pinOutpost: (outpostId: WorkspaceId, isPinned: boolean) =>
      tryRequest(client.request(pinOutpostRequestOf(outpostId, isPinned))),
    realms,
    /** Reorders Outposts on the host, holding a refusal for the sidebar to show. */
    reorderOutposts: (workspaceIds: ReadonlyArray<WorkspaceId>) =>
      tryRequest(client.request({ _tag: "ReorderOutposts", workspaceIds: [...workspaceIds] })),
    switchRealm,
    tryRequest,
  };
}
