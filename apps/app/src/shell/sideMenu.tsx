import type { MissionId, ThreadId } from "@outlore/contracts";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { CrestPill, CrestView, crestKeyOf, crestPillRealmsOf, realmCardOfKey, useCrestPillStyle } from "../crest";
import { messageOf, type ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { fontSizes, fonts, makeThemedStyles, radii, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealmCreation } from "../realmManagement";
import { useRealmListing, useRealms } from "../realms";
import { SettingsIcon } from "../ui/settingsIcons";
import { unreadCountOf } from "./chronicleFeed";
import { borderlandsName } from "./phoneSelection";
import { menuPlaces, type Place } from "./placeCatalog";
import type { OutpostListing } from "./questTree";
import { emptyActivity, openActivityRow } from "./realmSidebar/activityRules";
import { ActivitySection } from "./realmSidebar/activitySection";
import { orderOutpostLine, outpostLineItemsOf, pinnedQuestsOf } from "./realmSidebar/outpostLineRules";
import { PinnedSection } from "./realmSidebar/pinnedSection";

const widest = 320;

/** The places of the Keep, which the side menu groups apart from the others. */
const keepPlaces: ReadonlyArray<Place> = ["Lore", "Archived"];

/** Props for the narrow window's side menu. */
export type SideMenuProps = {
  readonly client: ServiceClient;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onOpen: (place: Place) => void;
  /** Opens an Outpost's channel, or the Borderlands' with null. */
  readonly onOpenChannel: (listing: OutpostListing | null) => void;
  readonly onOpenMission: (missionId: MissionId) => void;
  /** Opens the phone's Quick open sheet. */
  readonly onOpenQuickOpen: () => void;
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
};

/**
 * The narrow window's side menu (realm-workspaces): it slides in from the left over the screen, over a scrim that
 * closes it, and holds what the Realm's sidebar holds on the desktop: the search that opens Quick open, Needs you and
 * Running, the Pins, the Outposts, and at its foot the pill of Crests with the Workshop. Hosts are managed in the
 * Workshop and no longer listed here.
 */
export function SideMenu({
  client,
  isOpen,
  onClose,
  onOpen,
  onOpenChannel,
  onOpenMission,
  onOpenQuickOpen,
  onOpenThread,
}: SideMenuProps) {
  const local = useLocalStyles();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(widest, Math.round(width * 0.82));
  const slide = useRef(new Animated.Value(isOpen ? 1 : 0)).current;
  const [isMounted, setMounted] = useState(isOpen);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    if (isOpen) setMounted(true);
    Animated.timing(slide, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
      toValue: isOpen ? 1 : 0,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished && !isOpen) setMounted(false);
    });
  }, [isOpen, slide]);
  const { activeRealm, activeRealmId, isUnreachable, realms, switchRealm } = useRealms();
  const { open: openRealmCreation } = useRealmCreation();
  const crestPillStyle = useCrestPillStyle();
  const { data } = useRealmListing(client, isOpen ? listedMissions : null);
  const { data: activity } = useServiceQuery(
    client,
    isOpen ? { _tag: "ReadRealmActivity", realmId: activeRealmId } : null,
  );
  const { data: chronicle } = useServiceQuery(
    client,
    isOpen ? { _tag: "ReadChronicle", realmId: activeRealmId } : null,
  );
  const missions = data?.missions ?? [];
  const outposts = data?.workspaces ?? [];
  const outpostRows = orderOutpostLine(outpostLineItemsOf(outposts, missions)).all;
  const pinnedQuests = pinnedQuestsOf(missions);
  const chronicleAttentionCount = unreadCountOf(chronicle ?? []);
  if (!isMounted) return null;
  const renderPlaces = (isWanted: (place: Place) => boolean) =>
    menuPlaces
      .filter((entry) => isWanted(entry.place))
      .map((entry) => (
        <Pressable
          accessibilityLabel={`${entry.label}. ${entry.note}`}
          accessibilityRole="button"
          key={entry.place}
          onPress={() => {
            onClose();
            onOpen(entry.place);
          }}
          style={({ pressed }) => [local.row, pressed && local.rowPressed]}
        >
          <Text style={local.rowText}>{entry.label}</Text>
          <Text style={local.note}>{entry.note}</Text>
        </Pressable>
      ));
  const questCountOf = (outpostId: string | null) =>
    missions.filter((mission) => mission.workspaceId === outpostId).length;
  const countNoteOf = (count: number) => (count === 1 ? "1 quest" : `${count} quests`);
  // A refusal of an unpin shows above the Crests, where the owner's eye is.
  const tryRequest = (request: Promise<unknown>) => {
    setFailure(null);
    request.catch((reason) => setFailure(messageOf(reason)));
  };
  return (
    <View pointerEvents="box-none" style={local.layer}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: slide }]}>
        <Pressable
          accessibilityLabel="Close the menu"
          accessibilityRole="button"
          onPress={onClose}
          style={local.scrim}
        />
      </Animated.View>
      <Animated.View
        accessibilityLabel="Menu"
        style={[
          local.panel,
          {
            transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-panelWidth, 0] }) }],
            width: panelWidth,
          },
        ]}
      >
        <ScrollView contentContainerStyle={local.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={local.header}>
            <CrestView crest={activeRealm.crest} isDimmed={isUnreachable} size={20} />
            <View style={local.headerText}>
              <Text numberOfLines={1} style={local.realmName}>
                {activeRealm.name}
              </Text>
              <Text numberOfLines={1} style={local.note}>
                {isUnreachable ? `${activeRealm.hostName} · unreachable` : activeRealm.hostName}
              </Text>
            </View>
            <SettingsIcon name="scroll" size={16} tint={colors.onGround} />
            {chronicleAttentionCount > 0 && (
              <Text accessibilityLabel={`${chronicleAttentionCount} unread in the Chronicle`} style={local.attention}>
                {chronicleAttentionCount}
              </Text>
            )}
          </View>
          {isUnreachable && (
            <Text accessibilityRole="alert" style={local.unreachable}>
              {`${activeRealm.hostName} is unreachable.`}
            </Text>
          )}
          <Pressable
            accessibilityLabel="Search"
            accessibilityRole="button"
            onPress={() => {
              onClose();
              onOpenQuickOpen();
            }}
            style={({ pressed }) => [local.searchRow, pressed && local.rowPressed]}
          >
            <Text style={local.searchLabel}>Search…</Text>
          </Pressable>
          <ActivitySection
            activity={activity ?? emptyActivity}
            onOpenRow={(row) => {
              onClose();
              openActivityRow(row, { onOpenMission, onOpenThread });
            }}
          />
          <PinnedSection
            isTouch
            missions={pinnedQuests}
            onOpenMission={(missionId) => {
              onClose();
              onOpenMission(missionId);
            }}
            onUnpin={(missionId) => tryRequest(client.request({ _tag: "PinQuest", isPinned: false, missionId }))}
            selectedMissionId={null}
          />
          <Text style={local.heading}>Outposts</Text>
          <Pressable
            accessibilityLabel={`${borderlandsName}. ${countNoteOf(questCountOf(null))}`}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              onOpenChannel(null);
            }}
            style={({ pressed }) => [local.row, pressed && local.rowPressed]}
          >
            <Text style={local.rowText}>{borderlandsName}</Text>
            <Text style={local.note}>{countNoteOf(questCountOf(null))}</Text>
          </Pressable>
          {outpostRows.map((outpost) => (
            <Pressable
              accessibilityLabel={`${outpost.name}. ${countNoteOf(questCountOf(outpost.id))}`}
              accessibilityRole="button"
              key={outpost.id}
              onPress={() => {
                onClose();
                onOpenChannel({ id: outpost.id, name: outpost.name });
              }}
              style={({ pressed }) => [local.row, pressed && local.rowPressed]}
            >
              <Text style={local.rowText}>{outpost.pinnedAt === null ? outpost.name : `${outpost.name} · Pinned`}</Text>
              <Text style={local.note}>{countNoteOf(questCountOf(outpost.id))}</Text>
            </Pressable>
          ))}
          <Text style={local.heading}>The Keep</Text>
          {renderPlaces((place) => keepPlaces.includes(place))}
          <Text style={local.heading}>More</Text>
          {renderPlaces((place) => !keepPlaces.includes(place))}
        </ScrollView>
        <View style={local.crestFooter}>
          {failure !== null && <Text style={local.failure}>{failure}</Text>}
          <View style={local.footerRow}>
            <CrestPill
              activeKey={crestKeyOf(activeRealm)}
              onAddRealm={() => {
                onClose();
                openRealmCreation();
              }}
              onSelectRealm={(key) => {
                const target = realmCardOfKey(realms, key);
                if (target !== null) switchRealm(target);
                onClose();
              }}
              realms={crestPillRealmsOf(realms)}
              style={crestPillStyle}
            />
            <Pressable
              accessibilityLabel="Workshop"
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onOpen("Settings");
              }}
              style={({ pressed }) => [local.workshopButton, pressed && local.rowPressed]}
            >
              <SettingsIcon name="gear" size={15} tint={colors.onGround} />
              <Text style={local.workshopLabel}>Workshop</Text>
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  attention: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    fontWeight: "600",
  },
  crestFooter: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  failure: {
    color: colors.dangerText,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    paddingBottom: 6,
  },
  footerRow: { alignItems: "center", flexDirection: "row", gap: 8, justifyContent: "space-between" },
  header: { alignItems: "center", flexDirection: "row", gap: 10, paddingHorizontal: 8 },
  headerText: { flex: 1, gap: 1 },
  heading: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
    letterSpacing: 0.8,
    marginBottom: 4,
    marginTop: 18,
    paddingHorizontal: 8,
    textTransform: "uppercase",
  },
  layer: { bottom: 0, left: 0, position: "absolute", right: 0, top: 0, zIndex: 30 },
  note: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  panel: {
    backgroundColor: colors.page,
    borderBottomRightRadius: 26,
    borderColor: colors.edge,
    borderRightWidth: 1,
    borderTopRightRadius: 26,
    bottom: 0,
    elevation: 16,
    left: 0,
    position: "absolute",
    shadowColor: colors.shadow,
    shadowOffset: { height: 0, width: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 30,
    top: 0,
  },
  realmName: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
  row: {
    alignItems: "center",
    borderRadius: radii.xl,
    flexDirection: "row",
    gap: 10,
    justifyContent: "space-between",
    minHeight: 44,
    paddingHorizontal: 10,
  },
  rowPressed: { backgroundColor: colors.controlHover },
  rowText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  scrim: { backgroundColor: "rgba(15,18,26,0.38)", bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
  scrollContent: { gap: 2, paddingBottom: 24, paddingHorizontal: 14, paddingTop: 28 },
  searchLabel: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.base },
  searchRow: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    marginTop: 16,
    minHeight: 40,
    paddingHorizontal: 12,
  },
  unreachable: {
    color: colors.dangerText,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    marginTop: 8,
    paddingHorizontal: 8,
  },
  workshopButton: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  workshopLabel: { color: colors.onGround, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "600" },
}));
