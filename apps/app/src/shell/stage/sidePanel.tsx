import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { PaneTabs, paneGutter } from "../../conversation/paneTabs";
import { useStyles } from "../../foundation/styles";
import { ExpandPanelButton, NewTabButton, SidePanelButton } from "../../ui/questHeaderButtons";

/** The panel's two tabs: the quests, and what is known about what is in view. */
export type PanelTab = "Details" | "Quests";

const panelTabs: ReadonlyArray<PanelTab> = ["Quests", "Details"];

/** The panel on the right: its tabs and a plus for a new quest, Expand and Hide at the head, then the chosen tab. */
export function SidePanel({
  children,
  isExpanded,
  isStarting,
  needingCount,
  onHide,
  onNewQuest,
  onSelect,
  onToggleExpand,
  selected,
  startFailure,
}: {
  readonly children: ReactNode;
  readonly isExpanded: boolean;
  /** Whether a new quest is on its way, which the plus waits out. */
  readonly isStarting: boolean;
  /** How many errands of the open quest need the owner, shown after Details, which lists them. */
  readonly needingCount: number;
  readonly onHide: () => void;
  readonly onNewQuest: () => void;
  readonly onSelect: (tab: PanelTab) => void;
  readonly onToggleExpand: () => void;
  readonly selected: PanelTab;
  /** Why the last new quest was refused, or null. */
  readonly startFailure: string | null;
}) {
  const styles = useStyles();
  return (
    <View style={local.panel}>
      <View style={local.head}>
        <PaneTabs counts={{ Details: needingCount }} names={panelTabs} onSelect={onSelect} selected={selected} />
        <NewTabButton isDisabled={isStarting} label="New quest" onPress={onNewQuest} />
        <View style={local.fill} />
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
  fill: { flex: 1 },
  head: { alignItems: "center", flexDirection: "row", gap: 4, padding: 8 },
  panel: { flex: 1 },
});
