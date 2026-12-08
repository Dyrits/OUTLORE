import type { MissionList, WorkspaceId } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import type { OutpostMark } from "../../foundation/outpostMark";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";
import { OutpostDragSource } from "../questDrag";
import { outpostPinLabelOf } from "./outpostPinRules";
import { type TreeActionItem, TreeActionMenu } from "./treeActionMenu";

type ListedOutpost = MissionList["workspaces"][number];

type Props = {
  readonly dot: OutpostMark | null;
  readonly isMenuOpen: boolean;
  readonly isOpen: boolean;
  readonly isPinned: boolean;
  readonly isSelected: boolean;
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

const useHeadingStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  arrow: { alignItems: "center", borderRadius: radii.sm, height: 22, justifyContent: "center", width: 20 },
  arrowText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  heading: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 4,
    minHeight: 30,
    paddingHorizontal: 6,
  },
  headingMain: { alignItems: "center", flex: 1, flexDirection: "row", gap: 6, minWidth: 0, paddingVertical: 4 },
  menuButton: { alignItems: "center", borderRadius: radii.sm, height: 22, justifyContent: "center", width: 22 },
  name: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "500" },
  pinMark: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
}));

/** One draggable Outpost heading row with fold arrow, status dot, pin mark, and inline Pin/Move menu. */
export function OutpostHeadingRow({
  dot,
  isMenuOpen,
  isOpen,
  isPinned,
  isSelected,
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
  const { colors } = useTheme();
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
      <OutpostDragSource outpostId={outpost.id}>
        <View style={[local.heading, isSelected && { backgroundColor: colors.controlActive }]}>
          <Pressable
            accessibilityLabel={`${isOpen ? "Collapse" : "Expand"} ${outpost.name}`}
            accessibilityRole="button"
            aria-expanded={isOpen}
            onPress={onToggleOpen}
            style={(state) => [local.arrow, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
          >
            <Text style={local.arrowText}>{isOpen ? "▾" : "▸"}</Text>
          </Pressable>
          <Pressable
            accessibilityLabel={outpost.name}
            accessibilityRole="button"
            onPress={() => onOpenOutpost(outpost)}
            style={(state) => [local.headingMain, handCursor, isHovered(state) && { opacity: 0.85 }]}
          >
            {dot !== null && <StateIndicator state={dot} />}
            <Text numberOfLines={1} style={local.name}>
              {outpost.name}
            </Text>
            {isPinned && <Text style={local.pinMark}>•</Text>}
          </Pressable>
          <Pressable
            accessibilityLabel={`${outpost.name} actions`}
            accessibilityRole="button"
            aria-expanded={isMenuOpen}
            onPress={onToggleMenu}
            style={(state) => [
              local.menuButton,
              handCursor,
              isHovered(state) && { backgroundColor: colors.controlHover },
            ]}
          >
            <Text style={local.arrowText}>⋯</Text>
          </Pressable>
        </View>
      </OutpostDragSource>
      {isMenuOpen && <TreeActionMenu accessibilityLabel={`${outpost.name} menu`} items={menuItems} />}
    </>
  );
}
