import type { MissionId, MissionList, WorkspaceId } from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import type { ServiceClient } from "../../foundation/client";
import { OutpostArchiveAction } from "../../outposts/outpostArchiveAction";
import { RenameOutpostDialog } from "../../outposts/renameOutpostDialog";
import { ContextMenuArea } from "../../ui/contextMenuArea";
import { useStartQuest } from "../useStartQuest";
import { outpostContextActionsOf } from "./outpostContextRules";
import { StartFailure } from "./startFailure";

type ListedOutpost = MissionList["workspaces"][number];

/** An Outpost's heading with its secondary-click menu, and the dialogs that menu's actions ask for. */
export function OutpostContextMenu({
  children,
  client,
  isPinned,
  isShown,
  moveDownIds,
  moveUpIds,
  onOpen,
  onOpenQuest,
  onPin,
  onReorder,
  outpost,
}: {
  children: ReactNode;
  client: ServiceClient;
  isPinned: boolean;
  isShown: boolean;
  moveDownIds: ReadonlyArray<WorkspaceId> | null;
  moveUpIds: ReadonlyArray<WorkspaceId> | null;
  onOpen: () => void;
  onOpenQuest: (missionId: MissionId) => void;
  onPin: (isPinned: boolean) => void;
  onReorder: (workspaceIds: ReadonlyArray<WorkspaceId>) => void;
  outpost: ListedOutpost;
}) {
  const quest = useStartQuest(client, outpost.id, onOpenQuest);
  const [asked, setAsked] = useState<"Archive" | "Rename" | null>(null);
  const actions = outpostContextActionsOf(
    { isPinned, moveDownIds, moveUpIds },
    {
      archive: () => setAsked("Archive"),
      newQuest: () => void quest.start(),
      open: onOpen,
      pin: onPin,
      rename: () => setAsked("Rename"),
      reorder: onReorder,
    },
  );
  return (
    <>
      <ContextMenuArea accessibilityLabel={`${outpost.name} context menu`} actions={actions}>
        {children}
      </ContextMenuArea>
      {asked === "Rename" && <RenameOutpostDialog client={client} onClose={() => setAsked(null)} outpost={outpost} />}
      {asked === "Archive" && (
        <OutpostArchiveAction
          client={client}
          isShown={isShown}
          onDismiss={() => setAsked(null)}
          workspaceId={outpost.id}
        />
      )}
      <StartFailure quest={quest} />
    </>
  );
}
