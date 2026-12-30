import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { PaneTabs, paneGutter } from "../../conversation/paneTabs";
import { useStyles } from "../../foundation/styles";
import { ExpandPanelButton, SidePanelButton } from "../../ui/questHeaderButtons";
import { AddTabMenu } from "./addTabMenu";
import { type AddableTab, addableTabs, type PanelTab } from "./panelTabs";

/** The panel on the right: its tabs and the plus that adds one, Expand and Hide at the head, then the chosen tab. */
export function SidePanel({
  children,
  isExpanded,
  isStarting,
  needingCount,
  onAddTab,
  onCloseTab,
  onHide,
  onNewQuest,
  onSelect,
  onToggleExpand,
  selected,
  startFailure,
  tabs,
  tabsToAdd,
}: {
  readonly children: ReactNode;
  readonly isExpanded: boolean;
  /** Whether a new quest is on its way, which the plus waits out. */
  readonly isStarting: boolean;
  /** How many errands of the open quest need the owner, shown after Details, which lists them. */
  readonly needingCount: number;
  readonly onAddTab: (tab: AddableTab) => void;
  readonly onCloseTab: (tab: PanelTab) => void;
  readonly onHide: () => void;
  readonly onNewQuest: () => void;
  readonly onSelect: (tab: PanelTab) => void;
  readonly onToggleExpand: () => void;
  readonly selected: PanelTab;
  /** Why the last new quest was refused, or null. */
  readonly startFailure: string | null;
  readonly tabs: ReadonlyArray<PanelTab>;
  readonly tabsToAdd: ReadonlyArray<AddableTab>;
}) {
  const styles = useStyles();
  return (
    <View style={local.panel}>
      <View style={local.head}>
        <View style={local.tabs}>
          <PaneTabs
            after={<AddTabMenu isStarting={isStarting} onAdd={onAddTab} onNewQuest={onNewQuest} tabs={tabsToAdd} />}
            closable={addableTabs}
            counts={{ Details: needingCount }}
            names={tabs}
            onClose={onCloseTab}
            onSelect={onSelect}
            selected={selected}
          />
        </View>
        <ExpandPanelButton isExpanded={isExpanded} onPress={onToggleExpand} />
        <SidePanelButton isShown onPress={onHide} />
      </View>
      {startFailure !== null && (
        <Text accessibilityRole="alert" style={[styles.error, local.failure]}>
          {startFailure}
        </Text>
      )}
      {children}
    </View>
  );
}

const local = StyleSheet.create({
  failure: { paddingHorizontal: paneGutter },
  head: { alignItems: "flex-start", flexDirection: "row", gap: 4, padding: 8 },
  panel: { flex: 1 },
  // The tabs take the room the two buttons leave, and wrap to a second line where they outgrow it.
  tabs: { flex: 1, minWidth: 0 },
});
