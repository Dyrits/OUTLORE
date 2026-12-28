import type { MissionId, MissionSummary, WorkspaceChoice } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { LoreScreen } from "../lore/lore";
import { OutpostPanel } from "../quests/outpostPanel";

/** What a channel says about its Outpost, or the Outpost's lore once it is opened from there. */
export function OutpostSection({
  client,
  isLoreOpen,
  missions,
  onLore,
  onOpenMission,
  outpost,
}: {
  readonly client: ServiceClient;
  readonly isLoreOpen: boolean;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly onLore: (isOpen: boolean) => void;
  readonly onOpenMission: (id: MissionId) => void;
  readonly outpost: WorkspaceChoice;
}) {
  return isLoreOpen ? (
    <LoreScreen
      client={client}
      onBack={() => onLore(false)}
      threadId={null}
      title={`Lore · ${outpost.name}`}
      workspaceId={outpost.id}
    />
  ) : (
    <OutpostPanel
      client={client}
      key={outpost.id}
      missions={missions}
      onOpenLore={() => onLore(true)}
      onSelect={onOpenMission}
      outpost={outpost}
    />
  );
}
