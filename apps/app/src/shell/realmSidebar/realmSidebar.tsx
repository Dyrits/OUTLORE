import type {
  MissionId,
  MissionList,
  MissionSummary,
  RealmCrest,
  RealmId,
  ThreadId,
  WorkspaceId,
} from "@outlore/contracts";
import { type ReactNode, useMemo, useState } from "react";
import { Pressable, ScrollView, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { CrestArtView } from "../../crest";
import type { ServiceClient } from "../../foundation/client";
import type { SidebarSide } from "../../foundation/sidebarPreferenceRules";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { checkboxSpacePropsOf } from "../panelList/checkboxKeys";
import { quickOpenShortcutLabelOf, shortcutPlatformOf } from "../quickOpen";
import { BottomBar } from "./bottomBar";
import { InboxRow } from "./inboxRow";
import { OutpostTree } from "./outpostTree";
import { useRealmSidebarStyles } from "./realmSidebarStyles";
import { readSidebarView, type SidebarViewMode, saveSidebarView } from "./sidebarViewStore";
import { StatusView } from "./statusView";

type ListedOutpost = MissionList["workspaces"][number];

/** What the sidebar says when the Realm's host cannot be reached. */
export const realmUnreachableNoteOf = (hostName: string) => `${hostName} is unreachable.`;

/** Props for the rewritten wide Realm sidebar (task 26). */
export type RealmSidebarProps = {
  readonly activeChannelId?: string | null | undefined;
  readonly activeMissionId?: MissionId | null | undefined;
  readonly activeThreadId?: ThreadId | null | undefined;
  /** The Realm Crests switcher (`CrestSwitcher` with + New Realm) mounted in the bottom bar. */
  readonly bottomSlot?: ReactNode;
  readonly client: ServiceClient;
  readonly crest?: RealmCrest;
  readonly frameStyle?: StyleProp<ViewStyle>;
  readonly hasChroniclerAttention?: boolean | undefined;
  readonly hostName: string;
  readonly inboxCount?: number | undefined;
  readonly isInboxSelected?: boolean | undefined;
  readonly isUnreachable?: boolean | undefined;
  readonly isWorkshopOpen?: boolean | undefined;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly notice?: string | null | undefined;
  readonly onAddRealm?: (() => void) | undefined;
  readonly onNewOutpost: () => void;
  readonly onOpenArchive: () => void;
  readonly onOpenBorderlands: () => void;
  readonly onOpenChronicler: () => void;
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onOpenInbox: () => void;
  readonly onOpenLore: () => void;
  readonly onOpenOutpost: (outpost: ListedOutpost) => void;
  readonly onOpenQuest: (missionId: MissionId) => void;
  readonly onOpenQuickOpen: () => void;
  readonly onOpenWorkshop: () => void;
  readonly onPinOutpost: (outpostId: WorkspaceId, isPinned: boolean) => void;
  readonly onReorderOutposts: (workspaceIds: ReadonlyArray<WorkspaceId>) => void;
  readonly onToggleSidebar?: (() => void) | undefined;
  readonly outposts: ReadonlyArray<ListedOutpost>;
  readonly realmId: RealmId;
  readonly realmName: string;
  readonly side?: SidebarSide | undefined;
  readonly usageSlot?: ReactNode;
};

const useSwitchStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  body: { flex: 1, minHeight: 0 },
  bodyContent: { gap: 4, paddingBottom: 8, paddingHorizontal: 4 },
  switchBar: {
    backgroundColor: colors.control,
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 2,
    marginHorizontal: 8,
    padding: 2,
  },
  switchButton: { alignItems: "center", borderRadius: radii.sm, flex: 1, justifyContent: "center", paddingVertical: 4 },
  switchLabel: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "500" },
  switchLabelActive: { color: colors.text, fontWeight: "600" },
}));

/**
 * The wide Realm sidebar (task 26): Realm & host, search, Inbox with count, Outposts/Status view switch, scrolling
 * view, usage meters & provider marks, and the flat bottom bar.
 */
export function RealmSidebar({
  activeChannelId,
  activeMissionId = null,
  activeThreadId = null,
  bottomSlot = null,
  client,
  crest,
  frameStyle,
  hasChroniclerAttention = false,
  hostName,
  inboxCount = 0,
  isInboxSelected = false,
  isUnreachable = false,
  isWorkshopOpen = false,
  missions,
  notice = null,
  onAddRealm,
  onNewOutpost,
  onOpenArchive,
  onOpenBorderlands,
  onOpenChronicler,
  onOpenErrand,
  onOpenInbox,
  onOpenLore,
  onOpenOutpost,
  onOpenQuest,
  onOpenQuickOpen,
  onOpenWorkshop,
  onPinOutpost,
  onReorderOutposts,
  onToggleSidebar,
  outposts,
  realmId,
  realmName,
  side = "left",
  usageSlot = null,
}: RealmSidebarProps) {
  const { colors } = useTheme();
  const styles = useRealmSidebarStyles();
  const local = useSwitchStyles();
  const [viewMode, setViewMode] = useState<SidebarViewMode>(() => readSidebarView());
  const platform = useMemo(shortcutPlatformOf, []);

  const chooseView = (next: SidebarViewMode) => {
    setViewMode(next);
    saveSidebarView(next);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.container, frameStyle]}>
        <View style={styles.header}>
          {crest === undefined ? null : <CrestArtView isActive name={realmName} number={crest.number} size={22} />}
          <View style={styles.headerIdentity}>
            <Text numberOfLines={1} style={styles.realmName}>
              {realmName}
            </Text>
            <Text numberOfLines={1} style={styles.muted}>
              {hostName}
            </Text>
          </View>
        </View>
        {isUnreachable ? (
          <Text accessibilityRole="alert" style={styles.notice}>
            {realmUnreachableNoteOf(hostName)}
          </Text>
        ) : null}

        <Pressable
          accessibilityLabel="Search"
          accessibilityRole="button"
          onPress={onOpenQuickOpen}
          style={(state) => [styles.search, handCursor, isHovered(state) && styles.hovered]}
        >
          <Text style={styles.searchLabel}>Search…</Text>
          <Text style={styles.searchShortcut}>{quickOpenShortcutLabelOf("quick-open", platform)}</Text>
        </Pressable>

        <View style={{ paddingHorizontal: 8 }}>
          <InboxRow count={inboxCount} isSelected={isInboxSelected} onPress={onOpenInbox} />
        </View>

        <View accessibilityRole="tablist" style={local.switchBar}>
          {(["Outposts", "Status"] as const).map((mode) => {
            const isActive = viewMode === mode;
            return (
              <Pressable
                accessibilityLabel={mode}
                accessibilityRole="tab"
                aria-selected={isActive}
                key={mode}
                onPress={() => chooseView(mode)}
                {...checkboxSpacePropsOf(() => chooseView(mode))}
                style={(state) => [
                  local.switchButton,
                  handCursor,
                  isActive && { backgroundColor: colors.canvas },
                  !isActive && isHovered(state) && { backgroundColor: colors.controlHover },
                ]}
              >
                <Text style={[local.switchLabel, isActive && local.switchLabelActive]}>{mode}</Text>
              </Pressable>
            );
          })}
        </View>

        {viewMode === "Outposts" ? (
          <ScrollView contentContainerStyle={local.bodyContent} style={local.body}>
            <OutpostTree
              activeChannelId={activeChannelId}
              activeMissionId={activeMissionId}
              activeThreadId={activeThreadId}
              client={client}
              missions={missions}
              onNewOutpost={onNewOutpost}
              onOpenBorderlands={onOpenBorderlands}
              onOpenErrand={onOpenErrand}
              onOpenOutpost={onOpenOutpost}
              onOpenQuest={onOpenQuest}
              onPinOutpost={onPinOutpost}
              onReorderOutposts={onReorderOutposts}
              outposts={outposts}
              realmId={realmId}
            />
          </ScrollView>
        ) : (
          <View style={local.body}>
            <StatusView
              activeMissionId={activeMissionId}
              activeThreadId={activeThreadId}
              client={client}
              onOpenErrand={onOpenErrand}
              onOpenQuest={onOpenQuest}
              realmId={realmId}
            />
          </View>
        )}

        {usageSlot}
        {notice !== null && (
          <Text accessibilityRole="alert" style={styles.notice}>
            {notice}
          </Text>
        )}

        <BottomBar
          crests={bottomSlot}
          hasChroniclerAttention={hasChroniclerAttention}
          isWorkshopOpen={isWorkshopOpen}
          onAddRealm={onAddRealm}
          onOpenArchive={onOpenArchive}
          onOpenChronicler={onOpenChronicler}
          onOpenLore={onOpenLore}
          onOpenWorkshop={onOpenWorkshop}
          onToggleSidebar={onToggleSidebar}
          side={side}
        />
      </View>
    </View>
  );
}
