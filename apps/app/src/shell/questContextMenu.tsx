import type { MissionSummary } from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { Text } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useEnding } from "../foundation/useEnding";
import { EndingConfirmation } from "../quests/missionActions";
import type { Destination } from "../quests/questMove";
import { RenameQuestDialog } from "../quests/renameQuestDialog";
import { ContextMenuArea } from "../ui/contextMenuArea";
import { OutpostDialog } from "../ui/outpostDialog";
import { questContextActionsOf } from "./questContextRules";

type QuestMenuProps = {
  children: ReactNode;
  client: ServiceClient;
  /** Where the quest can move; none where the list offers no move. */
  destinations?: ReadonlyArray<Destination>;
  onMoveTo?: (destination: Destination) => void;
  onOpen: () => void;
  quest: MissionSummary;
};

/** A quest's row with its secondary-click menu, and the dialogs that menu's actions ask for. */
export function QuestContextMenu({
  isShown,
  ...row
}: QuestMenuProps & {
  /** Whether the quest is the one on show, so that archiving it leaves it. */
  isShown: boolean;
}) {
  const styles = useStyles();
  const ending = useEnding(row.client, row.quest, isShown);
  return (
    <>
      <QuestMenuArea {...row} ending={ending} />
      {ending.pending !== null && (
        <OutpostDialog isBusy={ending.isBusy} onCancel={ending.cancel} title={row.quest.title}>
          <EndingConfirmation ending={ending} />
        </OutpostDialog>
      )}
      {ending.error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {ending.error}
        </Text>
      )}
    </>
  );
}

/**
 * The secondary-click menu alone, for a row that keeps its quest's ending itself and says its confirmation and refusal:
 * one ending for the row's menus, so that neither offers what the other has on its way.
 */
export function QuestMenuArea({
  children,
  client,
  destinations = [],
  ending,
  onMoveTo = () => {},
  onOpen,
  quest,
}: QuestMenuProps & { ending: ReturnType<typeof useEnding> }) {
  const [isRenaming, setIsRenaming] = useState(false);
  const actions =
    ending.isBusy || ending.pending !== null
      ? []
      : questContextActionsOf(quest, destinations, {
          archive: () => ending.start("Archived"),
          markDone: () => ending.start("Fulfilled"),
          markNotDone: () => void ending.run(() => client.request({ _tag: "ReopenMission", missionId: quest.id })),
          move: onMoveTo,
          open: onOpen,
          rename: () => setIsRenaming(true),
        });
  return (
    <>
      <ContextMenuArea accessibilityLabel={`${quest.title} menu`} actions={actions}>
        {children}
      </ContextMenuArea>
      {isRenaming && (
        <RenameQuestDialog
          client={client}
          missionId={quest.id}
          onClose={() => setIsRenaming(false)}
          title={quest.title}
        />
      )}
    </>
  );
}
