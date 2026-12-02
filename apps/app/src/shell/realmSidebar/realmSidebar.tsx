import type {
  MissionId,
  MissionSummary,
  RealmActivity,
  RealmActivityRow,
  ThreadId,
  WorkspaceChoice,
  WorkspaceId,
} from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { Pressable, ScrollView, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { SettingsIcon } from "../../ui/settingsIcons";
import { ActivitySection } from "./activitySection";
import { type FlyoutTarget, flyoutTitleOf, isSameFlyoutTarget } from "./flyoutRules";
import { OutpostFlyout } from "./outpostFlyout";
import { type LineShortcut, OutpostLine } from "./outpostLine";
import { outpostLineItemsOf, pinnedQuestsOf } from "./outpostLineRules";
import { PinnedSection } from "./pinnedSection";
import type { PinPanes } from "./pinRow";
import { useRealmSidebarStyles } from "./realmSidebarStyles";

/** Props for the Realm sidebar composing header, search, activity, pins, Outposts line, and bottom bar. */
export type RealmSidebarProps = {
  readonly activity: RealmActivity;
  readonly bottomSlot?: ReactNode;
  readonly chronicleAttentionCount?: number;
  readonly hostName: string;
  /** Whether the Realm's host cannot be reached, which the sidebar says under its header. */
  readonly isUnreachable?: boolean;
  readonly isWorkshopOpen?: boolean;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly now?: number;
  /** Starts a quest in the Borderlands; the flyout's button is left out when it is not given. */
  readonly onNewQuestInBorderlands?: (() => void) | undefined;
  readonly onNewQuestInOutpost: (outpostId: WorkspaceId) => void;
  /** Starts a Ritual in an Outpost; the flyout's button is left out when it is not given. */
  readonly onNewRitualInOutpost?: ((outpostId: WorkspaceId) => void) | undefined;
  readonly onNewOutpost?: (() => void) | undefined;
  readonly onOpenBorderlands?: (() => void) | undefined;
  readonly onOpenChannel: (outpostId: WorkspaceId) => void;
  readonly onOpenChronicle: () => void;
  readonly onOpenMission: (missionId: MissionId) => void;
  /** Opens Quick open; the search field is left out while it is not given. */
  readonly onOpenQuickOpen?: (() => void) | undefined;
  readonly onOpenRow: (row: RealmActivityRow) => void;
  readonly onOpenWorkshop: () => void;
  /** Pins or unpins an Outpost on the host. */
  readonly onPinOutpost?: ((outpostId: WorkspaceId, isPinned: boolean) => void) | undefined;
  /** Unpins a quest from the Pinned section. */
  readonly onUnpinQuest?: ((missionId: MissionId) => void) | undefined;
  readonly outposts: ReadonlyArray<WorkspaceChoice>;
  /** Where Pins read the device's Arrangements from, to map their panes. */
  readonly pinPanes?: PinPanes | undefined;
  readonly realmName: string;
  readonly selectedMissionId?: MissionId | null;
  readonly selectedOutpostId?: WorkspaceId | null;
  readonly selectedThreadId?: ThreadId | null;
  /** Further pages that sit on the Outposts line, such as Lore and the Archive. */
  readonly shortcuts?: ReadonlyArray<LineShortcut>;
  /** The style that frames the sidebar, such as an island's. */
  readonly footerSlot?: ReactNode;
  readonly frameStyle?: StyleProp<ViewStyle>;
  readonly usageSlot?: ReactNode;
};

/** Renders a Realm's full sidebar: header, Quick open search, Needs you, Running, Pins, Outposts line, and bottom bar. */
export function RealmSidebar({
  activity,
  bottomSlot = null,
  chronicleAttentionCount = 0,
  footerSlot = null,
  frameStyle,
  hostName,
  isUnreachable = false,
  isWorkshopOpen = false,
  missions,
  now = Date.now(),
  onNewOutpost,
  onNewQuestInBorderlands,
  onNewQuestInOutpost,
  onNewRitualInOutpost,
  onOpenBorderlands,
  onOpenChannel,
  onOpenChronicle,
  onOpenMission,
  onOpenQuickOpen,
  onOpenRow,
  onOpenWorkshop,
  onPinOutpost,
  onUnpinQuest,
  outposts,
  pinPanes,
  realmName,
  selectedMissionId = null,
  selectedOutpostId = null,
  selectedThreadId = null,
  shortcuts = [],
  usageSlot = null,
}: RealmSidebarProps) {
  const { colors } = useTheme();
  const styles = useRealmSidebarStyles();
  const pinnedQuests = pinnedQuestsOf(missions);
  const outpostItems = outpostLineItemsOf(outposts, missions);
  const [flyout, setFlyout] = useState<FlyoutTarget | null>(null);
  const chooseFlyout = (target: FlyoutTarget) =>
    setFlyout((current) => (current !== null && isSameFlyoutTarget(current, target) ? null : target));
  const chronicleLabel = chronicleAttentionCount > 0 ? `Chronicle, ${chronicleAttentionCount} unread` : "Chronicle";

  const flyoutOutpost = flyout?.kind === "outpost" ? flyout : null;
  const flyoutPin = outpostItems.find((item) => item.id === flyoutOutpost?.id)?.pinnedAt ?? null;
  return (
    <View style={styles.root}>
      <View style={[styles.container, frameStyle]}>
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
        {isUnreachable ? (
          <Text accessibilityRole="alert" style={styles.notice}>
            {`${hostName} is unreachable.`}
          </Text>
        ) : null}

        {onOpenQuickOpen === undefined ? null : (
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
        )}

        <ScrollView contentContainerStyle={styles.bodyContent} style={styles.body}>
          <ActivitySection activity={activity} now={now} onOpenRow={onOpenRow} selectedThreadId={selectedThreadId} />

          <PinnedSection
            missions={pinnedQuests}
            onOpenMission={onOpenMission}
            onUnpin={onUnpinQuest}
            panes={pinPanes}
            selectedMissionId={selectedMissionId}
          />

          <OutpostLine
            flyout={flyout}
            onChooseFlyout={chooseFlyout}
            onNewOutpost={onNewOutpost}
            outposts={outpostItems}
            selectedOutpostId={selectedOutpostId}
            shortcuts={shortcuts}
          />
        </ScrollView>

        {footerSlot}
        {footerSlot}
        <View style={styles.bottomBar}>
          <View style={styles.bottomSlot}>{bottomSlot}</View>
          <Pressable
            accessibilityLabel="Workshop"
            accessibilityRole="button"
            accessibilityState={{ selected: isWorkshopOpen }}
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
      {flyout === null ? null : (
        <OutpostFlyout
          isPinned={flyoutPin !== null}
          missions={missions}
          onClose={() => setFlyout(null)}
          onNewQuest={flyoutOutpost === null ? onNewQuestInBorderlands : () => onNewQuestInOutpost(flyoutOutpost.id)}
          onNewRitual={
            flyoutOutpost === null || onNewRitualInOutpost === undefined
              ? undefined
              : () => onNewRitualInOutpost(flyoutOutpost.id)
          }
          onOpenChannel={flyoutOutpost === null ? onOpenBorderlands : () => onOpenChannel(flyoutOutpost.id)}
          onOpenMission={onOpenMission}
          onTogglePin={
            flyoutOutpost === null || onPinOutpost === undefined
              ? undefined
              : () => onPinOutpost(flyoutOutpost.id, flyoutPin === null)
          }
          target={flyout}
          title={flyoutTitleOf(flyout, outpostItems)}
        />
      )}
    </View>
  );
}
