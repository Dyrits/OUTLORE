import type { MissionId, MissionSummary } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import type { SidebarSide } from "../../foundation/sidebarPreferenceRules";
import { stateLabels } from "../../foundation/theme";
import { ConversationDragSource } from "../../ui/conversationDrag";
import { handCursor, isHovered } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";
import { type FlyoutTarget, flyoutMissionsOf, seeAllLabelOf } from "./flyoutRules";
import { useOutpostLineStyles } from "./outpostLineStyles";
import { useEscapeKey } from "./useEscapeKey";
import { useFocusReturn } from "./useFocusReturn";

/** The flyout's place and quests, and the actions it offers, each left out when it is not given. */
export type OutpostFlyoutProps = {
  readonly isPinned?: boolean;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly onClose: () => void;
  readonly onNewQuest?: (() => void) | undefined;
  readonly onNewRitual?: (() => void) | undefined;
  readonly onOpenChannel?: (() => void) | undefined;
  readonly onOpenMission: (missionId: MissionId) => void;
  readonly onSeeAll?: (() => void) | undefined;
  readonly onTogglePin?: (() => void) | undefined;
  /** The window edge the sidebar stands at, away from which the flyout opens. */
  readonly side?: SidebarSide;
  readonly target: FlyoutTarget;
  readonly title: string;
};

/** The flyout of an Outpost, of the Borderlands or of the Rituals, drawn beside the sidebar over the panes and put away by Escape. */
export function OutpostFlyout({
  isPinned = false,
  missions,
  onClose,
  onNewQuest,
  onNewRitual,
  onOpenChannel,
  onOpenMission,
  onSeeAll,
  onTogglePin,
  side = "left",
  target,
  title,
}: OutpostFlyoutProps) {
  const styles = useOutpostLineStyles();
  const { frameRef, returnFocus } = useFocusReturn(target.kind === "outpost" ? target.id : target.kind);
  const close = () => {
    returnFocus();
    onClose();
  };
  useEscapeKey(true, close);
  const { items, total } = flyoutMissionsOf(missions, target);
  const seeAllLabel = seeAllLabelOf(total, items.length);
  const done = (action: () => void) => () => {
    action();
    close();
  };
  const actions = [
    { isPrimary: true, label: "New quest", onPress: onNewQuest },
    { isPrimary: false, label: "New Ritual", onPress: onNewRitual },
    {
      isPrimary: false,
      label: total > items.length ? `Open channel (${total})` : "Open channel",
      onPress: onOpenChannel,
    },
    { isPrimary: false, label: seeAllLabel ?? "See all", onPress: seeAllLabel === null ? undefined : onSeeAll },
  ].flatMap((action) => (action.onPress === undefined ? [] : [{ ...action, onPress: action.onPress }]));
  return (
    <View
      accessibilityLabel={`${title} flyout`}
      ref={frameRef}
      style={[styles.flyout, side === "right" && styles.flyoutAtRight]}
    >
      <View style={styles.panelHeader}>
        <Text numberOfLines={1} style={styles.panelTitle}>
          {title}
        </Text>
        {onTogglePin === undefined ? null : (
          <Pressable
            accessibilityLabel={isPinned ? `Unpin ${title}` : `Pin ${title}`}
            accessibilityRole="button"
            accessibilityState={{ selected: isPinned }}
            onPress={onTogglePin}
            style={handCursor}
          >
            <Text style={styles.muted}>{isPinned ? "Unpin" : "Pin"}</Text>
          </Pressable>
        )}
        <Pressable accessibilityLabel={`Close ${title}`} accessibilityRole="button" onPress={close} style={handCursor}>
          <Text style={styles.muted}>Close</Text>
        </Pressable>
      </View>
      {items.length === 0 ? <Text style={styles.muted}>Nothing here yet.</Text> : null}
      {items.map((mission) => {
        const errandCount = Math.max(0, mission.threadCount - 1);
        const errandLabel = errandCount === 1 ? "1 errand" : `${errandCount} errands`;
        const label = [mission.title, stateLabels[mission.state], ...(errandCount > 0 ? [errandLabel] : [])].join(", ");
        return (
          <ConversationDragSource key={mission.id} missionId={mission.id} threadId={mission.topThreadId}>
            <Pressable
              accessibilityLabel={label}
              accessibilityRole="button"
              onPress={done(() => onOpenMission(mission.id))}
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
          </ConversationDragSource>
        );
      })}
      <View style={styles.actionsRow}>
        {actions.map((action) => (
          <Pressable
            accessibilityRole="button"
            key={action.label}
            onPress={done(action.onPress)}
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
  );
}
