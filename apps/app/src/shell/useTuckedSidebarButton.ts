import { useMemo } from "react";
import type { ServiceClient } from "../foundation/client";
import type { SidebarSide } from "../foundation/sidebarPreferenceRules";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { realmKeyOf, useRealms } from "../realms";
import type { TopBarSidebar } from "./topBarSidebarButton";

type Input = {
  readonly client: ServiceClient;
  readonly hotkeyAction: () => void;
  readonly isOverlay: boolean;
  readonly isPinned: boolean;
  readonly isTucked: boolean;
  readonly side: SidebarSide;
  readonly togglePin: () => void;
};

/** What the tucked toggle says: what waits in the Inbox, and that the Realm whose Crest it shows needs the owner. */
export const tuckedSidebarLabelOf = (realmName: string, inboxCount: number, hasAttention: boolean): string => {
  const waiting = inboxCount > 0 ? `, ${inboxCount} in Inbox` : "";
  const attention = hasAttention ? `, ${realmName}, needs you` : "";
  return `Show sidebar${waiting}${attention} (⌘B)`;
};

/** Computes the wide top bar's sidebar toggle button, carrying the Realm Crest and Inbox count while tucked. */
export function useTuckedSidebarButton({
  client,
  hotkeyAction,
  isOverlay,
  isPinned,
  isTucked,
  side,
  togglePin,
}: Input): TopBarSidebar | undefined {
  const { activeRealm, activeRealmId, needsOwner } = useRealms();
  const hasAttention = (needsOwner.get(realmKeyOf(activeRealm)) ?? 0) > 0;
  const { data: tuckedInbox } = useServiceQuery(
    client,
    isTucked ? { _tag: "ReadInbox", realmId: activeRealmId } : null,
  );
  const tuckedInboxCount = tuckedInbox?.rows.length ?? 0;
  return useMemo(() => {
    if (isTucked) {
      return {
        crest: activeRealm.crest,
        hasAttention,
        inboxCount: tuckedInboxCount,
        isPinned: false,
        label: tuckedSidebarLabelOf(activeRealm.name, tuckedInboxCount, hasAttention),
        onToggle: hotkeyAction,
        realmName: activeRealm.name,
        side,
      };
    }
    return isOverlay ? { isPinned, onToggle: togglePin, side } : void 0;
  }, [
    activeRealm.crest,
    activeRealm.name,
    hasAttention,
    hotkeyAction,
    isOverlay,
    isPinned,
    isTucked,
    side,
    togglePin,
    tuckedInboxCount,
  ]);
}
