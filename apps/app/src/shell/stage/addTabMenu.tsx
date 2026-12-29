import { StyleSheet } from "react-native";
import { Path } from "react-native-svg";
import { TabMark } from "../../conversation/tabMarks";
import { useTheme } from "../../foundation/theme";
import { ActionMenu, type MenuAction } from "../../ui/actionMenu";
import { HeaderIcon } from "../../ui/questHeaderButtons";
import type { AddableTab } from "./panelTabs";

/** The plus after the panel's tabs: what can be added as a tab, then a new quest (CHG-1090). */
export function AddTabMenu({
  isStarting,
  onAdd,
  onNewQuest,
  tabs,
}: {
  /** Whether a new quest is on its way, which the menu waits out. */
  readonly isStarting: boolean;
  readonly onAdd: (tab: AddableTab) => void;
  readonly onNewQuest: () => void;
  /** The tabs not added yet that have something to show. */
  readonly tabs: ReadonlyArray<AddableTab>;
}) {
  const { colors } = useTheme();
  const added: MenuAction[] = tabs.map((name) => ({
    label: name,
    mark: <TabMark name={name} size={16} tint={colors.textSecondary} />,
    onPress: () => onAdd(name),
  }));
  return (
    <ActionMenu
      accessibilityLabel="Add to the panel"
      actions={[
        ...added,
        {
          label: "New quest",
          mark: <TabMark name="Quests" size={16} tint={colors.textSecondary} />,
          onPress: onNewQuest,
          startsGroup: added.length > 0,
        },
      ]}
      buttonStyle={local.button}
      hasTooltip
      isDisabled={isStarting}
      mark={
        <HeaderIcon color={colors.textSecondary}>
          <Path d="M12 5v14M5 12h14" />
        </HeaderIcon>
      }
      width={200}
    />
  );
}

const local = StyleSheet.create({ button: { height: 30, width: 30 } });
