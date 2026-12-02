import type { MissionId, MissionSummary, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { stateLabels, useTheme } from "../../foundation/theme";
import { handCursor, isHovered, noFocusRing } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";
import { filterOutposts, type OutpostLineItem, orderOutpostLine } from "./outpostLineRules";
import { useOutpostLineStyles } from "./outpostLineStyles";

/** Props for the single-row Outposts line, its overflow search list, and its Outpost flyout. */
export type OutpostLineProps = {
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly onNewQuestInOutpost: (outpostId: WorkspaceId) => void;
  readonly onOpenChannel: (outpostId: WorkspaceId) => void;
  readonly onOpenMission: (missionId: MissionId) => void;
  readonly outposts: ReadonlyArray<OutpostLineItem>;
  readonly selectedOutpostId?: WorkspaceId | null;
};

/** Renders the single-row Outposts strip (up to four plus overflow) with inline search and quest flyout. */
export function OutpostLine({
  missions,
  onNewQuestInOutpost,
  onOpenChannel,
  onOpenMission,
  outposts,
  selectedOutpostId = null,
}: OutpostLineProps) {
  const { colors } = useTheme();
  const styles = useOutpostLineStyles();
  const [isOverflowOpen, setIsOverflowOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [flyoutOutpostId, setFlyoutOutpostId] = useState<WorkspaceId | null>(null);
  if (outposts.length === 0) return null;

  const { all, overflowCount, visible } = orderOutpostLine(outposts);
  const filteredOutposts = filterOutposts(all, query);
  const flyoutOutpost = flyoutOutpostId === null ? null : (all.find((item) => item.id === flyoutOutpostId) ?? null);
  const flyoutMissions =
    flyoutOutpost === null ? [] : missions.filter((mission) => mission.workspaceId === flyoutOutpost.id);
  const toggleFlyout = (outpostId: WorkspaceId) => {
    setFlyoutOutpostId((current) => (current === outpostId ? null : outpostId));
    setIsOverflowOpen(false);
  };
  const runAndClose = (action: () => void) => {
    action();
    setFlyoutOutpostId(null);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Outposts</Text>
      <View style={styles.row}>
        {visible.map((outpost) => {
          const isActive = flyoutOutpostId === outpost.id || selectedOutpostId === outpost.id;
          return (
            <Pressable
              accessibilityLabel={outpost.name}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              key={outpost.id}
              onPress={() => toggleFlyout(outpost.id)}
              style={(state) => [
                styles.control,
                styles.chip,
                styles.outpostChip,
                handCursor,
                isHovered(state) && styles.hovered,
                isActive && styles.chipActive,
              ]}
            >
              {outpost.pinnedAt !== null ? <View style={styles.pinDot} /> : null}
              <Text numberOfLines={1} style={[styles.chipText, isActive && styles.chipTextActive]}>
                {outpost.name}
              </Text>
            </Pressable>
          );
        })}
        {overflowCount > 0 ? (
          <Pressable
            accessibilityLabel={`Show ${overflowCount} more outposts`}
            accessibilityRole="button"
            onPress={() => setIsOverflowOpen((open) => !open)}
            style={(state) => [
              styles.control,
              styles.chip,
              styles.overflowChip,
              handCursor,
              isHovered(state) && styles.hovered,
              isOverflowOpen && styles.chipActive,
            ]}
          >
            <Text style={[styles.chipText, isOverflowOpen && styles.chipTextActive]}>{`+${overflowCount}`}</Text>
          </Pressable>
        ) : null}
      </View>

      {isOverflowOpen ? (
        <View style={styles.panel}>
          <TextInput
            accessibilityLabel="Filter outposts"
            onChangeText={setQuery}
            placeholder="Filter outposts…"
            placeholderTextColor={colors.placeholder}
            style={[styles.control, styles.input, noFocusRing]}
            value={query}
          />
          {filteredOutposts.length === 0 ? (
            <Text style={styles.muted}>No matching outposts.</Text>
          ) : (
            filteredOutposts.map((outpost) => (
              <Pressable
                accessibilityLabel={outpost.name}
                accessibilityRole="button"
                key={outpost.id}
                onPress={() => toggleFlyout(outpost.id)}
                style={(state) => [styles.item, handCursor, isHovered(state) && styles.hovered]}
              >
                {outpost.pinnedAt !== null ? <View style={styles.pinDot} /> : null}
                <Text numberOfLines={1} style={styles.itemText}>
                  {outpost.name}
                </Text>
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      {flyoutOutpost !== null ? (
        <View style={styles.panel}>
          <View style={styles.panelHeader}>
            <Text numberOfLines={1} style={styles.panelTitle}>
              {flyoutOutpost.name}
            </Text>
            <Pressable
              accessibilityLabel={`Close ${flyoutOutpost.name}`}
              accessibilityRole="button"
              onPress={() => setFlyoutOutpostId(null)}
              style={handCursor}
            >
              <Text style={styles.muted}>Close</Text>
            </Pressable>
          </View>
          {flyoutMissions.length === 0 ? (
            <Text style={styles.muted}>No quests yet.</Text>
          ) : (
            flyoutMissions.map((mission) => {
              const errandCount = Math.max(0, mission.threadCount - 1);
              const errandLabel = errandCount === 1 ? "1 errand" : `${errandCount} errands`;
              const missionLabel = [
                mission.title,
                stateLabels[mission.state],
                ...(errandCount > 0 ? [errandLabel] : []),
              ].join(", ");
              return (
                <Pressable
                  accessibilityLabel={missionLabel}
                  accessibilityRole="button"
                  key={mission.id}
                  onPress={() => runAndClose(() => onOpenMission(mission.id))}
                  style={(state) => [styles.item, handCursor, isHovered(state) && styles.hovered]}
                >
                  <StateIndicator state={mission.state} />
                  <Text numberOfLines={1} style={styles.itemText}>
                    {mission.title}
                  </Text>
                  {errandCount > 0 ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{errandCount}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })
          )}
          <View style={styles.actionsRow}>
            {[
              { isPrimary: true, label: "New quest", onPress: () => onNewQuestInOutpost(flyoutOutpost.id) },
              { isPrimary: false, label: "Open channel", onPress: () => onOpenChannel(flyoutOutpost.id) },
            ].map((action) => (
              <Pressable
                accessibilityRole="button"
                key={action.label}
                onPress={() => runAndClose(action.onPress)}
                style={(state) => [
                  styles.control,
                  styles.action,
                  action.isPrimary && styles.actionPrimary,
                  handCursor,
                  isHovered(state) && styles.hovered,
                ]}
              >
                <Text style={[styles.actionLabel, action.isPrimary && styles.actionPrimaryLabel]}>{action.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
