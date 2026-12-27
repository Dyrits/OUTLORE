import type {
  MissionId,
  MissionList,
  MissionSummary,
  RealmCrest,
  RealmId,
  ThreadId,
  WorkspaceId,
} from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { Pressable, ScrollView, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { CrestArtView } from "../../crest";
import type { ServiceClient } from "../../foundation/client";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { checkboxSpacePropsOf } from "../panelList/checkboxKeys";
import type { SidebarPage } from "../placeCatalog";
import { BottomBar } from "./bottomBar";
import { OutpostTree } from "./outpostTree";
import { useRealmSidebarStyles } from "./realmSidebarStyles";
import { SidebarNav } from "./sidebarNav";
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
  readonly hostName: string;
  readonly inboxCount?: number | undefined;
  readonly isUnreachable?: boolean | undefined;
  readonly isWorkshopOpen?: boolean | undefined;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly notice?: string | null | undefined;
  readonly onAddRealm?: (() => void) | undefined;
  readonly onNewOutpost: () => void;
  readonly onOpenArchive: () => void;
  readonly onOpenBorderlands: () => void;
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onOpenInbox: () => void;
  readonly onOpenLore: () => void;
  readonly onOpenOutpost: (outpost: ListedOutpost) => void;
  readonly onOpenQuest: (missionId: MissionId) => void;
  readonly onOpenQuickOpen: () => void;
  /** Starts an empty quest from the button above the named rows. */
  readonly onStartQuest: () => void;
  readonly isStartingQuest?: boolean | undefined;
  readonly onOpenReserves: () => void;
  readonly onOpenWorkshop: () => void;
  readonly onPinOutpost: (outpostId: WorkspaceId, isPinned: boolean) => void;
  readonly onReorderOutposts: (workspaceIds: ReadonlyArray<WorkspaceId>) => void;
  /** The named page on show, whose row is filled. */
  readonly openPage?: SidebarPage | null | undefined;
  readonly outposts: ReadonlyArray<ListedOutpost>;
  readonly realmId: RealmId;
  readonly realmName: string;
  readonly usageSlot?: ReactNode;
};

const useSwitchStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  body: { flex: 1, minHeight: 0 },
  bodyContent: { gap: 4, paddingBottom: 8, paddingHorizontal: 4 },
  section: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 4,
    paddingLeft: 14,
    paddingRight: 8,
  },
  sectionTitle: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  switchBar: { backgroundColor: colors.control, borderRadius: radii.md, flexDirection: "row", gap: 2, padding: 2 },
  switchButton: { alignItems: "center", borderRadius: radii.sm, paddingHorizontal: 10, paddingVertical: 3 },
  switchLabel: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "500" },
  switchLabelActive: { color: colors.text, fontWeight: "600" },
}));

/**
 * The wide Realm sidebar (task 26): Realm & host, the named rows (Search, Inbox, Lore, Reserves, Archive), the
 * Outposts as a tree or by status, usage meters & provider marks, and the flat bottom bar.
 */
export function RealmSidebar({
  activeChannelId,
  activeMissionId = null,
  activeThreadId = null,
  bottomSlot = null,
  client,
  crest,
  frameStyle,
  hostName,
  inboxCount = 0,
  isUnreachable = false,
  isWorkshopOpen = false,
  missions,
  notice = null,
  onAddRealm,
  onNewOutpost,
  onOpenArchive,
  onOpenBorderlands,
  onOpenErrand,
  onOpenInbox,
  onOpenLore,
  onOpenOutpost,
  onOpenQuest,
  onOpenQuickOpen,
  onOpenReserves,
  onStartQuest,
  isStartingQuest = false,
  onOpenWorkshop,
  onPinOutpost,
  onReorderOutposts,
  openPage = null,
  outposts,
  realmId,
  realmName,
  usageSlot = null,
}: RealmSidebarProps) {
  const { colors } = useTheme();
  const styles = useRealmSidebarStyles();
  const local = useSwitchStyles();
  const [viewMode, setViewMode] = useState<SidebarViewMode>(() => readSidebarView());

  const chooseView = (next: SidebarViewMode) => {
    setViewMode(next);
    saveSidebarView(next);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.container, frameStyle]}>
        <View style={styles.header}>
          {crest === undefined ? null : <CrestArtView name={realmName} number={crest.number} size={22} />}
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

        <SidebarNav
          inboxCount={inboxCount}
          isStartingQuest={isStartingQuest}
          onOpenArchive={onOpenArchive}
          onOpenInbox={onOpenInbox}
          onOpenLore={onOpenLore}
          onOpenQuickOpen={onOpenQuickOpen}
          onOpenReserves={onOpenReserves}
          onStartQuest={onStartQuest}
          openPage={openPage}
        />

        <View style={local.section}>
          <Text style={local.sectionTitle}>Outposts</Text>
          <View accessibilityRole="tablist" style={local.switchBar}>
            {(
              [
                { label: "Tree", mode: "Outposts" },
                { label: "Status", mode: "Status" },
              ] as const
            ).map(({ label, mode }) => {
              const isActive = viewMode === mode;
              return (
                <Pressable
                  accessibilityLabel={label}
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
                  <Text style={[local.switchLabel, isActive && local.switchLabelActive]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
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
          isWorkshopOpen={isWorkshopOpen}
          onAddRealm={onAddRealm}
          onOpenWorkshop={onOpenWorkshop}
        />
      </View>
    </View>
  );
}
