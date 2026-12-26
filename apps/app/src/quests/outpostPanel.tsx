import type { MissionId, MissionSummary, WorkspaceChoice } from "@outlore/contracts";
import { memo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { ConnectorChoicePanel } from "../connectors";
import { boardOf } from "../foundation/boardColumns";
import type { ServiceClient } from "../foundation/client";
import { timeOf } from "../foundation/formatting";
import { costTextOf, tokenCountOf, totalTokensOf } from "../foundation/labels";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, stateLabels, useTheme } from "../foundation/theme";
import { OutpostArchiveAction } from "../outposts/outpostArchiveAction";
import { OutpostName } from "../outposts/outpostName";
import { Group, Row } from "./panelRows";
import { usePanelStyles } from "./panelStyles";

/** One row of an overview's list: a quest's name and where it stands; pressing it selects the quest. */
function OverviewRow({ mission, onPress }: { mission: MissionSummary; onPress: () => void }) {
  const { stateTones } = useTheme();
  const frame = usePanelStyles();
  const local = useLocalStyles();
  const tone = stateTones[mission.state];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [local.overviewRow, pressed && frame.pressed]}
    >
      <View style={[local.overviewDot, { backgroundColor: tone.color }]} />
      <Text numberOfLines={1} style={local.overviewRowText}>
        {mission.title}
      </Text>
      <Text numberOfLines={1} style={local.overviewRowMeta}>
        {[stateLabels[mission.state], mission.workspaceName].filter((part) => part !== null).join(" · ")}
      </Text>
    </Pressable>
  );
}

/** The count of quests in each column, then what needs the owner and what is underway, each a press away from its panel. */
function QuestLedger({
  missions,
  onSelect,
}: {
  missions: ReadonlyArray<MissionSummary>;
  onSelect: (id: MissionId) => void;
}) {
  const { colors, stateTones } = useTheme();
  const frame = usePanelStyles();
  const local = useLocalStyles();
  const ledgerColumns = [
    { color: colors.danger, column: "Attention" },
    { color: colors.underway, column: "Underway" },
    { color: stateTones.Resting.color, column: "Resting" },
    { color: colors.success, column: "Fulfilled" },
  ] as const;
  const board = boardOf(missions);
  const lists = [
    { label: "Attention", rows: board.Attention },
    { label: "Underway", rows: board.Underway },
  ] as const;
  return (
    <>
      <View style={frame.group}>
        <Text accessibilityRole="header" style={frame.groupLabel}>
          The quest ledger
        </Text>
        <View style={local.ledger}>
          {ledgerColumns.map(({ column, color }) => (
            <View key={column} style={local.ledgerTile}>
              <Text style={[local.ledgerCount, { color }]}>{board[column].length}</Text>
              <Text style={local.ledgerLabel}>{stateLabels[column]}</Text>
            </View>
          ))}
        </View>
      </View>
      {lists.map(
        ({ label, rows }) =>
          rows.length > 0 && (
            <View key={label} style={frame.group}>
              <Text accessibilityRole="header" style={frame.groupLabel}>
                {label}
              </Text>
              <View style={frame.card}>
                {rows.slice(0, 5).map((mission) => (
                  <OverviewRow key={mission.id} mission={mission} onPress={() => onSelect(mission.id)} />
                ))}
                {rows.length > 5 && <Text style={local.overviewMore}>+ {rows.length - 5} more</Text>}
              </View>
            </View>
          ),
      )}
    </>
  );
}

/**
 * What the board's side panel shows for an outpost while no quest is chosen: its name, its folder, the ledger
 * of its quests, and those needing the owner or underway.
 */
export const OutpostPanel = memo(function OutpostPanel({
  client,
  missions,
  onOpenLore,
  onSelect,
  outpost,
}: {
  client: ServiceClient;
  missions: ReadonlyArray<MissionSummary>;
  /** Opens the lore kept for this outpost. */
  onOpenLore: () => void;
  onSelect: (id: MissionId) => void;
  outpost: WorkspaceChoice;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const frame = usePanelStyles();
  const lastActivity = missions.length === 0 ? null : Math.max(...missions.map((mission) => mission.lastActivityAt));
  const cost = costTextOf({
    estimated: missions.reduce((sum, { consumption }) => sum + consumption.estimated, 0),
    reported: missions.reduce((sum, { consumption }) => sum + consumption.reported, 0),
  });
  const tokens = missions.reduce((sum, { consumption }) => sum + totalTokensOf(consumption), 0);
  const spentText = `${tokenCountOf(tokens)} tokens${cost === null ? "" : ` · ${cost}`}`;
  return (
    <View style={frame.panel}>
      <ScrollView contentContainerStyle={frame.content} style={styles.flex}>
        <View style={frame.hero}>
          <Text style={frame.kicker}>Outpost</Text>
          <View style={frame.heroRow}>
            <OutpostName client={client} outpost={outpost} textStyle={frame.heroName} />
          </View>
          <Text numberOfLines={2} style={local.meta}>
            {outpost.path ?? "Tied to no folder"}
          </Text>
        </View>
        <Group label="Details">
          <Row label="Quests" value={String(missions.length)} />
          <Row
            label="Errands"
            value={String(missions.reduce((sum, mission) => sum + Math.max(0, mission.threadCount - 1), 0))}
          />
          {lastActivity !== null && <Row label="Last active" value={timeOf(lastActivity)} />}
          <Row label="Spent" value={spentText} />
        </Group>
        <Group label="Lore">
          <Row label="What this outpost has learned" onPress={onOpenLore} />
        </Group>
        <ConnectorChoicePanel client={client} key={outpost.id} level={{ _tag: "Outpost", outpostId: outpost.id }} />
        <QuestLedger missions={missions} onSelect={onSelect} />
        <OutpostArchiveAction client={client} workspaceId={outpost.id} />
      </ScrollView>
    </View>
  );
});

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  ledger: { flexDirection: "row", gap: 8 },
  ledgerCount: { fontFamily: fonts.sans, fontSize: 24, fontWeight: "700" },
  ledgerLabel: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  ledgerTile: {
    alignItems: "center",
    backgroundColor: colors.control,
    borderRadius: radii.md,
    flex: 1,
    gap: 2,
    paddingVertical: 10,
  },
  meta: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
  overviewDot: { borderRadius: radii.pill, height: 8, width: 8 },
  overviewMore: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, padding: 10 },
  overviewRow: { alignItems: "center", flexDirection: "row", gap: 8, minHeight: 38, paddingHorizontal: 12 },
  overviewRowMeta: { color: colors.textMuted, flexShrink: 1, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  overviewRowText: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.md },
}));
