import type { MissionId, ThreadId } from "@outlore/contracts";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { CrestSwitcher, CrestView } from "../crest";
import type { ServiceClient } from "../foundation/client";
import { useTheme } from "../foundation/theme";
import { useRealmCreation } from "../realmManagement";
import { SettingsIcon } from "../ui/settingsIcons";
import { PhoneOutpostRow } from "./phoneOutpostRow";
import { borderlandsName } from "./phoneSelection";
import { menuPlaces, type Place } from "./placeCatalog";
import type { OutpostListing } from "./questTree";
import {
  ActivitySection,
  openActivityRow,
  orderOutpostLine,
  outpostLineItemsOf,
  PinnedSection,
  pinnedQuestsOf,
  pinPanesOf,
  realmUnreachableNoteOf,
} from "./realmSidebar";
import { useSideMenuStyles } from "./sideMenuStyles";
import { useRealmSidebarData } from "./useRealmSidebarData";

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
  const local = useSideMenuStyles();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(widest, Math.round(width * 0.82));
  const slide = useRef(new Animated.Value(isOpen ? 1 : 0)).current;
  const [isMounted, setMounted] = useState(isOpen);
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
  const { open: openRealmCreation } = useRealmCreation();
  const {
    activeRealm,
    activity,
    chronicleAttentionCount,
    failure,
    isUnreachable,
    missions,
    outposts,
    pinOutpost,
    realms,
    switchRealm,
    unpinQuest,
  } = useRealmSidebarData(client, isOpen);
  const outpostRows = orderOutpostLine(outpostLineItemsOf(outposts, missions)).all;
  const pinnedQuests = pinnedQuestsOf(missions);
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
              {realmUnreachableNoteOf(activeRealm.hostName)}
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
            activity={activity}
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
            onUnpin={unpinQuest}
            panes={pinPanesOf(client, activeRealm.hostId)}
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
            <PhoneOutpostRow
              key={outpost.id}
              note={countNoteOf(questCountOf(outpost.id))}
              onOpen={() => {
                onClose();
                onOpenChannel({ id: outpost.id, name: outpost.name });
              }}
              onTogglePin={() => pinOutpost(outpost.id, outpost.pinnedAt === null)}
              outpost={outpost}
            />
          ))}
          <Text style={local.heading}>The Keep</Text>
          {renderPlaces((place) => keepPlaces.includes(place))}
          <Text style={local.heading}>More</Text>
          {renderPlaces((place) => !keepPlaces.includes(place))}
        </ScrollView>
        <View style={local.crestFooter}>
          {failure !== null && <Text style={local.failure}>{failure}</Text>}
          <View style={local.footerRow}>
            <CrestSwitcher
              activeRealm={activeRealm}
              onAddRealm={openRealmCreation}
              onSettle={onClose}
              realms={realms}
              switchRealm={switchRealm}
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
