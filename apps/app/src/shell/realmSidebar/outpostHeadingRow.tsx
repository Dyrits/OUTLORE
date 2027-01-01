import type { MissionId, MissionList, WorkspaceId } from "@outlore/contracts";
import { Text } from "react-native";
import type { ServiceClient } from "../../foundation/client";
import type { OutpostMark } from "../../foundation/outpostMark";
import { fontSizes, makeThemedStyles } from "../../foundation/theme";
import { StateIndicator } from "../../ui/stateMarks";
import { OutpostDragSource } from "../questDrag";
import { OutpostContextMenu } from "./outpostContextMenu";
import { TreeRow } from "./treeRow";

type ListedOutpost = MissionList["workspaces"][number];

type Props = {
  readonly client: ServiceClient;
  readonly onOpenQuest: (missionId: MissionId) => void;
  readonly dot: OutpostMark | null;
  readonly isOpen: boolean;
  readonly isPinned: boolean;
  readonly isSelected: boolean;
  /** Whether the Outpost or something in it is on show. */
  readonly isShown: boolean;
  readonly moveDownIds: ReadonlyArray<WorkspaceId> | null;
  readonly moveUpIds: ReadonlyArray<WorkspaceId> | null;
  readonly onOpenOutpost: (outpost: ListedOutpost) => void;
  readonly onPinOutpost: (outpostId: WorkspaceId, isPinned: boolean) => void;
  readonly onReorderOutposts: (workspaceIds: ReadonlyArray<WorkspaceId>) => void;
  readonly onToggleOpen: () => void;
  readonly outpost: ListedOutpost;
};

const useHeadingStyles = makeThemedStyles((colors, { fonts }) => ({
  pinMark: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
}));

/** One draggable Outpost heading row with fold arrow, status dot, pin mark, and secondary-click menu. */
export function OutpostHeadingRow({
  client,
  onOpenQuest,
  dot,
  isOpen,
  isPinned,
  isSelected,
  isShown,
  moveDownIds,
  moveUpIds,
  onOpenOutpost,
  onPinOutpost,
  onReorderOutposts,
  onToggleOpen,
  outpost,
}: Props) {
  const local = useHeadingStyles();

  return (
    <OutpostContextMenu
      client={client}
      isPinned={isPinned}
      isShown={isShown}
      moveDownIds={moveDownIds}
      moveUpIds={moveUpIds}
      onOpen={() => onOpenOutpost(outpost)}
      onOpenQuest={onOpenQuest}
      onPin={(next) => onPinOutpost(outpost.id, next)}
      onReorder={onReorderOutposts}
      outpost={outpost}
    >
      <OutpostDragSource outpostId={outpost.id}>
        <TreeRow
          density="heading"
          fold={{ isOpen, name: outpost.name, onToggle: onToggleOpen }}
          isSelected={isSelected}
          label={outpost.name}
          mark={dot === null ? null : <StateIndicator state={dot} />}
          onPress={() => onOpenOutpost(outpost)}
          title={outpost.name}
          trailing={isPinned ? <Text style={local.pinMark}>•</Text> : null}
        />
      </OutpostDragSource>
    </OutpostContextMenu>
  );
}
