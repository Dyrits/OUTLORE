import type {
  MissionId,
  MissionSummary,
  RealmActivity,
  RealmActivityRow,
  RealmCrest,
  ThreadId,
  WorkspaceChoice,
  WorkspaceId,
} from "@outlore/contracts";
import { type ElementRef, type ReactNode, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { CrestView } from "../../crest";
import type { SidebarSide } from "../../foundation/sidebarPreferenceRules";
import { useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { SettingsIcon } from "../../ui/settingsIcons";
import { quickOpenShortcutLabelOf, shortcutPlatformOf } from "../quickOpen";
import { ActivitySection } from "./activitySection";
import { type FlyoutTarget, flyoutActionsOf, flyoutTitleOf, isSameFlyoutTarget } from "./flyoutRules";
import { OutpostFlyout } from "./outpostFlyout";
import { OutpostLine } from "./outpostLine";
import { outpostLineItemsOf, pinnedQuestsOf } from "./outpostLineRules";
import { PinnedSection } from "./pinnedSection";
import type { PinPanes } from "./pinRow";
import { useRealmSidebarStyles } from "./realmSidebarStyles";
import { WorkshopMenu } from "./workshopMenu";

/** What the sidebar says when the Realm's host cannot be reached. */
export const realmUnreachableNoteOf = (hostName: string) => `${hostName} is unreachable.`;

/** Props for the Realm sidebar composing header, search, activity, pins, the Outposts line, and the floating dock. */
export type RealmSidebarProps = {
  readonly activity: RealmActivity;
  /** The Realm's Crest pill, docked at the foot beside the Workshop's gear. */
  readonly bottomSlot?: ReactNode;
  readonly chronicleAttentionCount?: number;
  /** The active Realm's Crest, drawn beside its name in the header. */
  readonly crest?: RealmCrest;
  readonly hostName: string;
  /** Whether the Realm's host cannot be reached, which the sidebar says under its header. */
  readonly isUnreachable?: boolean;
  readonly isWorkshopOpen?: boolean;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly now?: number;
  /** A refusal to tell above the dock, such as a quest start the host refused; null shows nothing. */
  readonly notice?: string | null;
  /** Starts a quest in the Borderlands; the flyout's button is left out when it is not given. */
  readonly onNewQuestInBorderlands?: (() => void) | undefined;
  readonly onNewQuestInOutpost: (outpostId: WorkspaceId) => void;
  /** Starts a Ritual in an Outpost; the flyout's button is left out when it is not given. */
  readonly onNewRitualInOutpost?: ((outpostId: WorkspaceId) => void) | undefined;
  readonly onNewOutpost?: (() => void) | undefined;
  readonly onOpenArchive: () => void;
  readonly onOpenBorderlands: () => void;
  readonly onOpenChannel: (outpostId: WorkspaceId) => void;
  readonly onOpenChronicle: () => void;
  readonly onOpenLore: () => void;
  readonly onOpenMission: (missionId: MissionId) => void;
  /** Opens Quick open from the search field. */
  readonly onOpenQuickOpen: () => void;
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
  /** The window edge the sidebar stands at, away from which its flyouts open. */
  readonly side?: SidebarSide;
  /** The style that frames the sidebar, such as an island's. */
  readonly frameStyle?: StyleProp<ViewStyle>;
  /** The usage ring in the header, which opens the host's usage details. */
  readonly usageSlot?: ReactNode;
};

/** Renders a Realm's full sidebar: header, Quick open search, Needs you, Running, Pins, Outposts line, and the floating dock. */
export function RealmSidebar({
  activity,
  bottomSlot = null,
  chronicleAttentionCount = 0,
  crest,
  frameStyle,
  hostName,
  isUnreachable = false,
  isWorkshopOpen = false,
  missions,
  notice = null,
  now = Date.now(),
  onNewOutpost,
  onNewQuestInBorderlands,
  onNewQuestInOutpost,
  onNewRitualInOutpost,
  onOpenArchive,
  onOpenBorderlands,
  onOpenChannel,
  onOpenChronicle,
  onOpenLore,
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
  side = "left",
  usageSlot = null,
}: RealmSidebarProps) {
  const { colors } = useTheme();
  const styles = useRealmSidebarStyles();
  const pinnedQuests = pinnedQuestsOf(missions);
  const outpostItems = outpostLineItemsOf(outposts, missions);
  const [flyout, setFlyout] = useState<FlyoutTarget | null>(null);
  const [isWorkshopMenuOpen, setIsWorkshopMenuOpen] = useState(false);
  const gear = useRef<ElementRef<typeof View>>(null);
  const platform = useMemo(shortcutPlatformOf, []);
  const chooseFlyout = (target: FlyoutTarget) => {
    setIsWorkshopMenuOpen(false);
    setFlyout((current) => (current !== null && isSameFlyoutTarget(current, target) ? null : target));
  };
  const chronicleLabel = chronicleAttentionCount > 0 ? `Chronicle, ${chronicleAttentionCount} unread` : "Chronicle";

  const isFlyoutPinned =
    flyout?.kind === "outpost" && (outpostItems.find((item) => item.id === flyout.id)?.pinnedAt ?? null) !== null;
  const flyoutHandlers = {
    onNewQuestInBorderlands,
    onNewQuestInOutpost,
    onNewRitualInOutpost,
    onOpenBorderlands,
    onOpenChannel,
    onPinOutpost,
    // The Workshop is a toggle: from it, the Rituals' card is already one scroll away, so a second press must not close it.
    onSeeRituals: isWorkshopOpen ? () => setFlyout(null) : onOpenWorkshop,
  };
  return (
    <View style={styles.root}>
      <View style={[styles.container, frameStyle]}>
        <View style={styles.header}>
          {crest === undefined ? null : <CrestView crest={crest} isActive size={22} />}
          <View style={styles.headerIdentity}>
            <Text numberOfLines={1} style={styles.realmName}>
              {realmName}
            </Text>
            <Text numberOfLines={1} style={styles.muted}>
              {hostName}
            </Text>
          </View>
          {usageSlot}
          <Pressable
            accessibilityLabel={chronicleLabel}
            accessibilityRole="button"
            onPress={() => {
              setIsWorkshopMenuOpen(false);
              onOpenChronicle();
            }}
            style={(state) => [styles.chronicleTag, handCursor, isHovered(state) && styles.hovered]}
          >
            <SettingsIcon name="scroll" size={13} tint={colors.textSecondary} />
            <Text style={styles.chronicleTagText}>{chronicleAttentionCount}</Text>
          </Pressable>
        </View>
        {isUnreachable ? (
          <Text accessibilityRole="alert" style={styles.notice}>
            {realmUnreachableNoteOf(hostName)}
          </Text>
        ) : null}

        <Pressable
          accessibilityLabel="Search"
          accessibilityRole="button"
          onPress={() => {
            setIsWorkshopMenuOpen(false);
            onOpenQuickOpen();
          }}
          style={(state) => [styles.search, handCursor, isHovered(state) && styles.hovered]}
        >
          <Text style={styles.searchLabel}>Search…</Text>
          <Text style={styles.searchShortcut}>{quickOpenShortcutLabelOf("quick-open", platform)}</Text>
        </Pressable>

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
          />
          <View style={styles.dockSpace} />
        </ScrollView>

        <View style={styles.dock}>
          {notice !== null && (
            <Text accessibilityRole="alert" style={styles.bottomNotice}>
              {notice}
            </Text>
          )}
          <View style={styles.dockPill}>
            <Pressable
              accessibilityLabel="Workshop and its menu"
              accessibilityRole="button"
              accessibilityState={{ expanded: isWorkshopMenuOpen, selected: isWorkshopOpen }}
              onPress={() => {
                setFlyout(null);
                setIsWorkshopMenuOpen((open) => !open);
              }}
              ref={gear}
              style={(state) => [
                styles.dockGear,
                handCursor,
                (isWorkshopMenuOpen || isWorkshopOpen) && styles.dockGearActive,
                isHovered(state) && styles.hovered,
              ]}
            >
              <SettingsIcon name="gear" size={16} tint={colors.onGround} />
            </Pressable>
            {bottomSlot}
          </View>
        </View>
        {isWorkshopMenuOpen ? (
          <WorkshopMenu
            onClose={() => setIsWorkshopMenuOpen(false)}
            onOpenArchive={onOpenArchive}
            onOpenLore={onOpenLore}
            onOpenWorkshop={onOpenWorkshop}
            trigger={gear}
          />
        ) : null}
      </View>
      {flyout === null ? null : (
        <OutpostFlyout
          {...flyoutActionsOf(flyout, flyoutHandlers, isFlyoutPinned)}
          isPinned={isFlyoutPinned}
          missions={missions}
          onClose={() => setFlyout(null)}
          onOpenMission={onOpenMission}
          side={side}
          target={flyout}
          title={flyoutTitleOf(flyout, outpostItems)}
        />
      )}
    </View>
  );
}
