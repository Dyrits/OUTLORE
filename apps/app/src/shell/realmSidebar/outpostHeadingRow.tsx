import type { MissionId, MissionList, WorkspaceId } from "@outlore/contracts";
import { Text } from "react-native";
import type { ServiceClient } from "../../foundation/client";
import type { OutpostMark } from "../../foundation/outpostMark";
import { fontSizes, makeThemedStyles } from "../../foundation/theme";
import { StateIndicator } from "../../ui/stateMarks";
import { OutpostDragSource } from "../questDrag";
import { OutpostContextMenu } from "./outpostContextMenu";
import { outpostPinLabelOf } from "./outpostPinRules";
import { type TreeActionItem, TreeActionMenu } from "./treeActionMenu";
import { TreeRow } from "./treeRow";

type ListedOutpost = MissionList["workspaces"][number];

type Props = {
  readonly client: ServiceClient;
  readonly onOpenQuest: (missionId: MissionId) => void;
  readonly dot: OutpostMark | null;
  readonly isMenuOpen: boolean;
  readonly isOpen: boolean;
  readonly isPinned: boolean;
  readonly isSelected: boolean;
  /** Whether the Outpost or something in it is on show. */
  readonly isShown: boolean;
  readonly moveDownIds: ReadonlyArray<WorkspaceId> | null;
  readonly moveUpIds: ReadonlyArray<WorkspaceId> | null;
  readonly onCloseMenu: () => void;
  readonly onOpenOutpost: (outpost: ListedOutpost) => void;
  readonly onPinOutpost: (outpostId: WorkspaceId, isPinned: boolean) => void;
  readonly onReorderOutposts: (workspaceIds: ReadonlyArray<WorkspaceId>) => void;
  readonly onToggleMenu: () => void;
  readonly onToggleOpen: () => void;
  readonly outpost: ListedOutpost;
};

const useHeadingStyles = makeThemedStyles((colors, { fonts }) => ({
  pinMark: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
}));

/** One draggable Outpost heading row with fold arrow, status dot, pin mark, and inline Pin/Move menu. */
export function OutpostHeadingRow({
  client,
  onOpenQuest,
  dot,
  isMenuOpen,
  isOpen,
  isPinned,
  isSelected,
  isShown,
  moveDownIds,
  moveUpIds,
  onCloseMenu,
  onOpenOutpost,
  onPinOutpost,
  onReorderOutposts,
  onToggleMenu,
  onToggleOpen,
  outpost,
}: Props) {
  const local = useHeadingStyles();
  const menuItems: ReadonlyArray<TreeActionItem> = [
    {
      accessibilityLabel: outpostPinLabelOf(outpost.name, isPinned),
      key: "pin",
      label: isPinned ? "Unpin" : "Pin",
      onPress: () => {
        onCloseMenu();
        onPinOutpost(outpost.id, !isPinned);
      },
    },
    ...(moveUpIds === null
      ? []
      : [
          {
            accessibilityLabel: `Move ${outpost.name} up`,
            key: "up",
            label: "Move up",
            onPress: () => {
              onCloseMenu();
              onReorderOutposts(moveUpIds);
            },
          },
        ]),
    ...(moveDownIds === null
      ? []
      : [
          {
            accessibilityLabel: `Move ${outpost.name} down`,
            key: "down",
            label: "Move down",
            onPress: () => {
              onCloseMenu();
              onReorderOutposts(moveDownIds);
            },
          },
        ]),
  ];

  return (
    <>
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
            menu={{ isOpen: isMenuOpen, label: `${outpost.name} actions`, onToggle: onToggleMenu }}
            onPress={() => onOpenOutpost(outpost)}
            title={outpost.name}
            trailing={isPinned ? <Text style={local.pinMark}>•</Text> : null}
          />
        </OutpostDragSource>
      </OutpostContextMenu>
      {isMenuOpen && <TreeActionMenu accessibilityLabel={`${outpost.name} menu`} items={menuItems} />}
    </>
  );
}
