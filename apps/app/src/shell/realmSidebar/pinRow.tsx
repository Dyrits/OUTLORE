import type { MissionId, MissionState, MissionSummary, ThreadState } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../../foundation/client";
import { makeThemedStyles, stateLabels, useTheme } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { handCursor, isHovered } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";
import { type PaneSlot, useSavedArrangement } from "../arrangement";
import { pinPaneMapOf, worstPaneStateOf } from "./pinPaneMap";
import { useRealmSidebarStyles } from "./realmSidebarStyles";

const mapSize = { height: 16, width: 28 };

/** What a Pin reads to map the quest's panes as this device keeps them. */
export type PinPanes = { readonly client: ServiceClient; readonly hostKey: string };

/** One Pin's row: the quest, its state, its place, and a button that unpins it. */
export type PinRowProps = {
  readonly isSelected: boolean;
  /** Whether the row is touched rather than clicked, which gives Unpin the 44-point target a finger needs. */
  readonly isTouch?: boolean | undefined;
  readonly mission: MissionSummary;
  readonly onOpenMission: (missionId: MissionId) => void;
  readonly onUnpin?: ((missionId: MissionId) => void) | undefined;
};

type Mapped = { readonly paneCount: number; readonly slots: ReadonlyArray<PaneSlot> };

function PinLine({
  isSelected,
  isTouch = false,
  mapped,
  mission,
  onOpenMission,
  onUnpin,
  state,
}: PinRowProps & { mapped: Mapped | null; state: MissionState | ThreadState }) {
  const styles = useRealmSidebarStyles();
  const local = useLocalStyles();
  const placeLabel = mission.workspaceName ?? "Borderlands";
  const errandCount = Math.max(0, mission.threadCount - 1);
  const errandLabel = errandCount === 1 ? "1 errand" : `${errandCount} errands`;
  const label = [
    mission.title,
    stateLabels[state],
    placeLabel,
    ...(errandCount > 0 ? [errandLabel] : []),
    ...(mapped === null ? [] : [`${mapped.paneCount} panes`]),
  ].join(", ");
  return (
    <View style={[styles.pinRow, isSelected && styles.selected]}>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        onPress={() => onOpenMission(mission.id)}
        style={(pointer) => [styles.pinMain, handCursor, isHovered(pointer) && styles.hovered]}
      >
        <StateIndicator state={state} />
        <Text numberOfLines={1} style={[styles.pinTitle, isSelected && styles.selectedText]}>
          {mission.title}
        </Text>
        {mapped === null ? null : <PaneMap slots={mapped.slots} />}
        <Text numberOfLines={1} style={styles.muted}>
          {placeLabel}
        </Text>
      </Pressable>
      {onUnpin === undefined ? null : (
        <Pressable
          accessibilityLabel={`Unpin ${mission.title}`}
          accessibilityRole="button"
          hitSlop={6}
          onPress={() => onUnpin(mission.id)}
          style={[handCursor, isTouch && local.touchTarget]}
        >
          <Text style={styles.muted}>Unpin</Text>
        </Pressable>
      )}
    </View>
  );
}

/** The shape of a quest's saved panes, one small box each. */
function PaneMap({ slots }: { slots: ReadonlyArray<PaneSlot> }) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <View aria-hidden style={[local.map, mapSize]}>
      {slots.map((slot) => (
        <View
          key={slot.paneId}
          style={[
            local.pane,
            {
              borderColor: colors.onGround,
              height: Math.max(1, slot.height - 1),
              left: slot.x,
              top: slot.y,
              width: Math.max(1, slot.width - 1),
            },
          ]}
        />
      ))}
    </View>
  );
}

function MappedPinRow({
  client,
  slots,
  ...row
}: PinRowProps & { client: ServiceClient; slots: ReadonlyArray<PaneSlot> }) {
  const { data } = useServiceQuery(client, { _tag: "ReadThreadTree", missionId: row.mission.id });
  const paneIds = slots.map((slot) => slot.paneId);
  const state = worstPaneStateOf(paneIds, data, row.mission.topThreadId, row.mission.state);
  return <PinLine {...row} mapped={{ paneCount: slots.length, slots }} state={state} />;
}

function ArrangedPinRow({ panes, ...row }: PinRowProps & { panes: PinPanes }) {
  const slots = pinPaneMapOf(useSavedArrangement(panes.hostKey, row.mission.id), mapSize);
  return slots === null ? (
    <PinLine {...row} mapped={null} state={row.mission.state} />
  ) : (
    <MappedPinRow {...row} client={panes.client} slots={slots} />
  );
}

/**
 * A Pin: with a saved Arrangement of several panes, a small map of them and the worst state among them; otherwise a
 * plain row with the quest's state.
 */
export function PinRow({ panes, ...row }: PinRowProps & { panes?: PinPanes | undefined }) {
  return panes === undefined ? (
    <PinLine {...row} mapped={null} state={row.mission.state} />
  ) : (
    <ArrangedPinRow {...row} panes={panes} />
  );
}

const useLocalStyles = makeThemedStyles(() => ({
  map: { position: "relative" },
  pane: { borderRadius: 1, borderWidth: 1, position: "absolute" },
  touchTarget: { justifyContent: "center", minHeight: 44 },
}));
