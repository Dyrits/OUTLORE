import { useMemo } from "react";
import type { ServiceClient } from "../foundation/client";
import type { SidebarSide } from "../foundation/sidebarPreferenceRules";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms";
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
  const { activeRealm, activeRealmId } = useRealms();
  const { data: tuckedInbox } = useServiceQuery(
    client,
    isTucked ? { _tag: "ReadInbox", realmId: activeRealmId } : null,
  );
  const tuckedInboxCount = tuckedInbox?.rows.length ?? 0;
  return useMemo(() => {
    if (isTucked) {
      return {
        crest: activeRealm.crest,
        inboxCount: tuckedInboxCount,
        isPinned: false,
        label: tuckedInboxCount > 0 ? `Show sidebar, ${tuckedInboxCount} in Inbox (⌘B)` : "Show sidebar (⌘B)",
        onToggle: hotkeyAction,
        realmName: activeRealm.name,
        side,
      };
    }
    return isOverlay ? { isPinned, onToggle: togglePin, side } : void 0;
  }, [
    activeRealm.crest,
    activeRealm.name,
    hotkeyAction,
    isOverlay,
    isPinned,
    isTucked,
    side,
    togglePin,
    tuckedInboxCount,
  ]);
}
