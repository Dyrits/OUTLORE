import type {
  MissionId,
  MissionSummary,
  RealmActivity,
  RealmActivityRow,
  ThreadId,
  WorkspaceChoice,
  WorkspaceId,
} from "@outlore/contracts";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { fontSizes, fonts, makeThemedStyles, radii, useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { SettingsIcon } from "../../ui/settingsIcons";
import { StateIndicator } from "../../ui/stateMarks";
import { ActivitySection } from "./activitySection";
import { OutpostLine } from "./outpostLine";
import { outpostLineItemsOf, pinnedQuestsOf } from "./outpostLineRules";

/** Props for the Realm sidebar composing header, search, activity, pins, Outposts line, and bottom bar. */
export type RealmSidebarProps = {
  readonly activity: RealmActivity;
  readonly bottomSlot?: ReactNode;
  readonly chronicleAttentionCount?: number;
  readonly hostName: string;
  readonly isWorkshopOpen?: boolean;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly now?: number;
  readonly onNewQuestInOutpost: (outpostId: WorkspaceId) => void;
  readonly onOpenChannel: (outpostId: WorkspaceId) => void;
  readonly onOpenChronicle: () => void;
  readonly onOpenMission: (missionId: MissionId) => void;
  readonly onOpenQuickOpen: () => void;
  readonly onOpenRow: (row: RealmActivityRow) => void;
  readonly onOpenWorkshop: () => void;
  readonly outposts: ReadonlyArray<WorkspaceChoice>;
  readonly realmName: string;
  readonly selectedMissionId?: MissionId | null;
  readonly selectedOutpostId?: WorkspaceId | null;
  readonly selectedThreadId?: ThreadId | null;
  readonly usageSlot?: ReactNode;
};

const useRealmSidebarStyles = makeThemedStyles((colors) => ({
  badge: {
    alignItems: "center",
    backgroundColor: colors.marker,
    borderColor: colors.accentText,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: "center",
    minWidth: 18,
    paddingHorizontal: 5,
  },
  badgeText: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  body: { flex: 1 },
  bodyContent: { gap: 14, paddingBottom: 12, paddingTop: 6 },
  bottomBar: {
    alignItems: "center",
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  bottomSlot: { flex: 1, minWidth: 0 },
  buttonRow: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 6,
    minHeight: 28,
    paddingHorizontal: 8,
  },
  container: { backgroundColor: colors.sidebar, borderRightColor: colors.border, borderRightWidth: 1, flex: 1 },
  header: { alignItems: "center", flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingTop: 10 },
  headerActions: { alignItems: "center", flexDirection: "row", gap: 4 },
  headerIdentity: { flex: 1, gap: 1, minWidth: 0 },
  heading: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
    letterSpacing: 0.4,
    paddingHorizontal: 8,
    textTransform: "uppercase",
  },
  hovered: { backgroundColor: colors.controlHover },
  muted: { color: colors.textMuted, flexShrink: 0, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  outlined: { borderColor: colors.edge, borderWidth: 1 },
  pinsSection: { gap: 4 },
  pinTitle: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.md },
  realmName: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "700" },
  search: {
    backgroundColor: colors.control,
    justifyContent: "space-between",
    marginHorizontal: 10,
    marginTop: 8,
    minHeight: 32,
    paddingHorizontal: 10,
  },
  searchLabel: { color: colors.placeholder, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  searchShortcut: { color: colors.textMuted, fontFamily: fonts.mono, fontSize: fontSizes.xs },
  selected: { backgroundColor: colors.controlActive },
  selectedText: { fontWeight: "600" },
  workshopActive: { backgroundColor: colors.controlActive, borderColor: colors.accent },
  workshopLabel: { color: colors.onGround, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
}));

/** Renders a Realm's full sidebar: header, Quick open search, Needs you, Running, Pins, Outposts line, and bottom bar. */
export function RealmSidebar({
  activity,
  bottomSlot = null,
  chronicleAttentionCount = 0,
  hostName,
  isWorkshopOpen = false,
  missions,
  now = Date.now(),
  onNewQuestInOutpost,
  onOpenChannel,
  onOpenChronicle,
  onOpenMission,
  onOpenQuickOpen,
  onOpenRow,
  onOpenWorkshop,
  outposts,
  realmName,
  selectedMissionId = null,
  selectedOutpostId = null,
  selectedThreadId = null,
  usageSlot = null,
}: RealmSidebarProps) {
  const { colors } = useTheme();
  const styles = useRealmSidebarStyles();
  const pinnedQuests = pinnedQuestsOf(missions);
  const outpostItems = outpostLineItemsOf(outposts, missions);
  const chronicleLabel = chronicleAttentionCount > 0 ? `Chronicle, ${chronicleAttentionCount} unread` : "Chronicle";

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerIdentity}>
          <Text numberOfLines={1} style={styles.realmName}>
            {realmName}
          </Text>
          <Text numberOfLines={1} style={styles.muted}>
            {hostName}
          </Text>
        </View>
        <View style={styles.headerActions}>
          {usageSlot}
          <Pressable
            accessibilityLabel={chronicleLabel}
            accessibilityRole="button"
            onPress={onOpenChronicle}
            style={(state) => [styles.buttonRow, handCursor, isHovered(state) && styles.hovered]}
          >
            <SettingsIcon name="scroll" size={16} tint={colors.onGround} />
            {chronicleAttentionCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{chronicleAttentionCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      <Pressable
        accessibilityLabel="Search"
        accessibilityRole="button"
        onPress={onOpenQuickOpen}
        style={(state) => [
          styles.buttonRow,
          styles.outlined,
          styles.search,
          handCursor,
          isHovered(state) && styles.hovered,
        ]}
      >
        <Text style={styles.searchLabel}>Search…</Text>
        <Text style={styles.searchShortcut}>⌘K</Text>
      </Pressable>

      <ScrollView contentContainerStyle={styles.bodyContent} style={styles.body}>
        <ActivitySection activity={activity} now={now} onOpenRow={onOpenRow} selectedThreadId={selectedThreadId} />

        {pinnedQuests.length > 0 ? (
          <View style={styles.pinsSection}>
            <Text style={styles.heading}>Pinned</Text>
            {pinnedQuests.map((mission) => {
              const isSelected = selectedMissionId === mission.id;
              const placeLabel = mission.workspaceName ?? "Borderlands";
              return (
                <Pressable
                  accessibilityLabel={`${mission.title}, ${placeLabel}`}
                  accessibilityRole="button"
                  key={mission.id}
                  onPress={() => onOpenMission(mission.id)}
                  style={(state) => [
                    styles.buttonRow,
                    handCursor,
                    isHovered(state) && styles.hovered,
                    isSelected && styles.selected,
                  ]}
                >
                  <StateIndicator state={mission.state} />
                  <Text numberOfLines={1} style={[styles.pinTitle, isSelected && styles.selectedText]}>
                    {mission.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.muted}>
                    {placeLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <OutpostLine
          missions={missions}
          onNewQuestInOutpost={onNewQuestInOutpost}
          onOpenChannel={onOpenChannel}
          onOpenMission={onOpenMission}
          outposts={outpostItems}
          selectedOutpostId={selectedOutpostId}
        />
      </ScrollView>

      <View style={styles.bottomBar}>
        <View style={styles.bottomSlot}>{bottomSlot}</View>
        <Pressable
          accessibilityLabel="Workshop"
          accessibilityRole="button"
          onPress={onOpenWorkshop}
          style={(state) => [
            styles.buttonRow,
            styles.outlined,
            handCursor,
            isHovered(state) && styles.hovered,
            isWorkshopOpen && styles.workshopActive,
          ]}
        >
          <SettingsIcon name="gear" size={15} tint={isWorkshopOpen ? colors.text : colors.onGround} />
          <Text style={styles.workshopLabel}>Workshop</Text>
        </Pressable>
      </View>
    </View>
  );
}
