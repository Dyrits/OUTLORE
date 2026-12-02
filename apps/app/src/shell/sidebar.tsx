import type { MissionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { memo, type ReactNode, useState } from "react";
import { type DimensionValue, Pressable, ScrollView, Text, View } from "react-native";
import { ReserveRows } from "../editors/budgets";
import { PlanUsageDots } from "../editors/planUsageDots";
import { messageOf, newRequestId, type ServiceClient } from "../foundation/client";
import { canHover } from "../foundation/inputModality";
import { useIslandFrame } from "../foundation/islands";
import { listedMissions } from "../foundation/queries";
import { useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { NewOutpostModal } from "../outposts/newOutpostModal";
import { outpostLabelOf } from "../outposts/outpostLabels";
import { MoveQuestModal } from "../quests/moveQuestModal";
import { type Destination, type MoveConfirmation, moveConfirmationOf } from "../quests/questMove";
import { useRealms } from "../realms";
import { useRitualFormNavigation } from "../rituals/ritualFormNavigation";
import { FoldChevron } from "../ui/foldChevron";
import { SettingsIcon } from "../ui/settingsIcons";
import { unreadCountOf } from "./chronicleFeed";
import { isRosterEmpty } from "./outpostRoster";
import { DropTarget, OutpostDragSource } from "./questDrag";
import { type OutpostListing, placementsOf, reorderedOutpostIds, toggledFold } from "./questTree";
import { Chevron, NewOutpostIcon, NewQuestIcon, useRowActions } from "./railActions";
import { railOutlineOf } from "./railOutline";
import { PlacementRows } from "./railPlacementRows";
import { OutpostHeader } from "./railQuests";
import { Divider, Row, ShowAll } from "./railRows";
import { isHovered, useRailStyles } from "./railStyles";

export type { Place } from "./placeCatalog";

/** The two sections that fold under a heading, named as the heading shows them. */
type Section = "Outposts" | "Borderlands";

/** A set of ids the owner toggles, as the expanded and collapsed rows of the tree. */
const useToggles = () => {
  const [set, setSet] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) => setSet((current) => toggledFold(current, id));
  return { set, setSet, toggle };
};

/** What the sidebar shows and asks: its callbacks keep one identity, so it skips rendering for another panel's change. */
export type SidebarProps = {
  client: ServiceClient;
  /** The open rail's width, as dragged. */
  width: DimensionValue;
  onOpenMission: (id: MissionId) => void;
  onOpenErrands: (id: MissionId) => void;
  onOpenQuestsTab: (listing: OutpostListing | null) => void;
  /** Opens the page that lists all of an outpost's quests. */
  onOpenChannel?: ((listing: OutpostListing | null) => void) | undefined;
  onOpenChronicle?: (() => void) | undefined;
  /** Opens an errand of a quest. */
  onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  hasLeftDivider?: boolean;
  /** Whether the Workshop (Settings) is the screen shown, which its row shows. */
  isWorkshopOpen: boolean;
  /** Opens the Workshop, or from it goes back to where the owner was before. */
  onWorkshop: () => void;
  openMission: MissionId | null;
  /** The errand open in the open quest, or null for the quest itself. */
  openThread: ThreadId | null;
};

/**
 * The left sidebar (CHG-0449): each outpost with its quests; the quests that
 * are in no outpost as ordinary rows; the buttons that visit an outpost and start a quest; and at the foot the menu of the other
 * places. Quests nest their errands at every depth, and the sidebar opens the path to the thread that is open.
 */
export const Sidebar = memo(function Sidebar({
  client,
  width,
  onOpenMission,
  onOpenErrands,
  onOpenQuestsTab,
  onOpenChannel,
  onOpenChronicle,
  onOpenThread,
  hasLeftDivider,
  isWorkshopOpen,
  onWorkshop,
  openMission,
  openThread,
}: SidebarProps) {
  const { colors } = useTheme();
  const local = useRailStyles();
  const { data } = useServiceQuery(client, listedMissions);
  const { data: settings } = useServiceQuery(client, { _tag: "ReadSettings" });
  // What the Chronicle's badge counts: the updates the owner has not read (CHG-0569).
  const { activeRealmId } = useRealms();
  const { data: chronicle } = useServiceQuery(client, { _tag: "ReadChronicle", realmId: activeRealmId });
  const unreadCount = unreadCountOf(chronicle ?? []);
  const placements = placementsOf(data?.missions ?? [], data?.workspaces ?? [], activeRealmId);
  const islands = useIslandFrame();
  // The menu that makes an outpost, tied to a folder or to none.
  const [isCreating, setIsCreating] = useState(false);
  const [outpostFolds, setOutpostFolds] = useState<ReadonlyMap<WorkspaceId, boolean>>(new Map());
  // Outposts and Borderlands fold under their headings, each the same way as an outpost.
  const foldedSections = useToggles();
  const isFolded = (section: Section) => foldedSections.set.has(section);
  const openQuests = useToggles();
  const collapsedThreads = useToggles();
  const outline = railOutlineOf(placements, openMission, openQuests.set);
  const borderlandQuests = outline.borderlands.quests.preview;
  const questProps = {
    client,
    collapsed: collapsedThreads.set,
    onOpenErrands,
    onOpenMission,
    onOpenThread,
    onToggle: openQuests.toggle,
    onToggleThread: collapsedThreads.toggle,
    openMission,
    openThread,
    shouldShowAgentThreads: settings?.shouldShowAgentThreads ?? true,
  };
  // The active outposts: a Ritual's outpost missing from them is archived, which its row marks.
  const outposts = data?.workspaces ?? [];

  // Starts an empty quest and opens it; its outpost unfolds to show it, and a refusal shows under the outpost.
  const [newQuestFailure, setNewQuestFailure] = useState<{ message: string; groupId: string } | null>(null);
  const startQuest = (groupId: string, outpostId: WorkspaceId | null) => {
    setNewQuestFailure(null);
    client
      .request({ _tag: "StartEmptyQuest", outpostId, requestId: newRequestId() })
      .then((started) => {
        if (outpostId !== null) setOutpostFolds((current) => new Map(current).set(outpostId, false));
        // The section the new quest stands in unfolds too.
        const section: Section = groupId === "none" ? "Borderlands" : "Outposts";
        foldedSections.setSet((current) => new Set([...current].filter((id) => id !== section)));
        onOpenMission(started.missionId);
      })
      .catch((reason) => setNewQuestFailure({ groupId, message: messageOf(reason) }));
  };
  const failureUnder = (groupId: string) =>
    newQuestFailure?.groupId === groupId && <Text style={local.newQuestFailure}>{newQuestFailure.message}</Text>;

  // A quest dropped on another place waits here for the owner's confirmation; nothing moves before it.
  const [pendingMove, setPendingMove] = useState<{
    confirmation: MoveConfirmation;
    destination: Destination;
    missionId: MissionId;
  } | null>(null);
  const dropOn = (destination: Destination) => (missionId: string) => {
    const mission = data?.missions.find((each) => each.id === missionId);
    const confirmation = mission === undefined ? null : moveConfirmationOf(mission, destination);
    if (mission !== undefined && confirmation !== null)
      setPendingMove({ confirmation, destination, missionId: mission.id });
  };

  // A new Ritual opens as the conversation area's own screen (CHG-0643), taking the outpost it was started in.
  const { open: openRitualForm } = useRitualFormNavigation();

  // An outpost dropped on another outpost takes the place before or after it; the whole new order is saved.
  const dropOutpostOn = (targetId: WorkspaceId) => (movedId: string, side: "before" | "after") => {
    const order = reorderedOutpostIds(
      placements.outposts.map((each) => each.workspace),
      movedId,
      targetId,
      side,
    );
    if (order === null) return;
    client
      .request({ _tag: "ReorderOutposts", workspaceIds: order.map((id) => id as WorkspaceId) })
      .catch((reason) => setNewQuestFailure({ groupId: targetId, message: messageOf(reason) }));
  };

  /**
   * An outpost: its name with the folder mark when it is tied to a folder, its quests beneath it while it is
   * unfolded, and the button for a new quest.
   */
  const outpostRow = ({ roster, workspace }: (typeof outline.outposts)[number]) => {
    const outpost = { id: workspace.id, name: workspace.name, path: workspace.path };
    const isEmpty = isRosterEmpty(roster);
    const isClosed = outpostFolds.get(outpost.id) ?? isEmpty;
    return (
      <DropTarget
        key={outpost.id}
        onDropOutpost={dropOutpostOn(outpost.id)}
        onDropQuest={dropOn({ id: outpost.id, name: outpost.name })}
      >
        <View>
          <OutpostDragSource outpostId={outpost.id}>
            <OutpostHeader
              isOpen={!isClosed}
              name={outpostLabelOf(outpost, data?.workspaces ?? [])}
              {...(onOpenChannel === undefined
                ? {}
                : { onOpenChannel: () => onOpenChannel({ id: outpost.id, name: outpost.name }) })}
              onNewQuest={() => startQuest(outpost.id, outpost.id)}
              onNewRitual={() => openRitualForm({ kind: "create", originMissionId: null, outpostPath: outpost.path })}
              onToggle={() => setOutpostFolds((current) => new Map(current).set(outpost.id, !isClosed))}
              path={outpost.path}
              questCount={roster.quests.count}
            />
          </OutpostDragSource>
          {failureUnder(outpost.id)}
          {!isClosed && isEmpty && <Text style={local.emptyOutpost}>No quests yet</Text>}
          {!isClosed && (
            <PlacementRows
              isQuestOpen={outline.isQuestOpen}
              outposts={outposts}
              questProps={questProps}
              quests={roster.quests.preview}
              rituals={roster.rituals.preview}
            />
          )}
          {!isClosed && roster.quests.count > roster.quests.preview.length && (
            <ShowAll
              label={`Show all ${roster.quests.count} quests`}
              onPress={() => onOpenQuestsTab({ id: outpost.id, name: outpost.name })}
              subject={outpost.name}
            />
          )}
        </View>
      </DropTarget>
    );
  };

  return (
    <View
      style={[
        local.sidebar,
        local.sidebarDesktop,
        hasLeftDivider && local.sidebarLeftDivider,
        islands?.island,
        { width },
      ]}
    >
      <ScrollView contentContainerStyle={[local.group, local.groupWithChronicle]} style={local.flex}>
        {onOpenChronicle !== undefined && (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={onOpenChronicle}
              style={(state) => [local.chronicleRow, (state.pressed || isHovered(state)) && local.rowHovered]}
            >
              <Text style={local.chronicleTitle}>Chronicle</Text>
              {unreadCount > 0 && (
                <View style={local.chronicleBadge}>
                  <Text style={local.chronicleBadgeText}>{unreadCount}</Text>
                </View>
              )}
            </Pressable>
            <Divider />
          </>
        )}
        <SectionTitle
          action={{
            icon: <NewOutpostIcon color={colors.textMuted} />,
            label: "Visit a new outpost",
            onPress: () => setIsCreating(true),
          }}
          isOpen={!isFolded("Outposts")}
          onToggle={() => foldedSections.toggle("Outposts")}
          title="Outposts"
        />
        {!isFolded("Outposts") && outline.outposts.length === 0 && (
          <Text style={local.emptyGroup}>No outpost to visit yet.</Text>
        )}
        {!isFolded("Outposts") && outline.outposts.map(outpostRow)}
        <Divider />
        <SectionTitle
          action={{
            icon: <NewQuestIcon color={colors.textMuted} />,
            label: "Start a new quest",
            onPress: () => startQuest("none", null),
          }}
          isOpen={!isFolded("Borderlands")}
          onOpen={onOpenChannel && (() => onOpenChannel(null))}
          onToggle={() => foldedSections.toggle("Borderlands")}
          title="Borderlands"
        />
        {failureUnder("none")}
        {!isFolded("Borderlands") && isRosterEmpty(outline.borderlands) && (
          <Text style={local.emptyGroup}>No quest in the Borderlands yet.</Text>
        )}
        {!isFolded("Borderlands") && (
          <PlacementRows
            isQuestOpen={outline.isQuestOpen}
            outposts={outposts}
            questProps={questProps}
            quests={borderlandQuests}
            rituals={outline.borderlands.rituals.preview}
          />
        )}
        {!isFolded("Borderlands") && outline.borderlands.quests.count > borderlandQuests.length && (
          <ShowAll
            label={`Show all ${outline.borderlands.quests.count} quests`}
            onPress={() => onOpenQuestsTab(null)}
            subject="the Borderlands"
          />
        )}
      </ScrollView>
      <View style={local.footer}>
        <SidebarFoot client={client} isWorkshopOpen={isWorkshopOpen} onWorkshop={onWorkshop} />
      </View>
      {pendingMove !== null && (
        <MoveQuestModal
          confirmation={pendingMove.confirmation}
          onCancel={() => setPendingMove(null)}
          onConfirm={() =>
            client.request({
              _tag: "MoveQuest",
              missionId: pendingMove.missionId,
              outpostId: pendingMove.destination.id,
            })
          }
        />
      )}
      {isCreating && (
        <NewOutpostModal
          client={client}
          initial={{ name: "", path: "" }}
          isFolderRequired={false}
          onCancel={() => setIsCreating(false)}
        />
      )}
    </View>
  );
});

/**
 * A quiet label over a group of the sidebar; pressing it folds or unfolds the group. Its creation button (a new outpost, a
 * new quest) stands at the end, shown like an outpost's buttons: on hover or keyboard focus, and always on a device that
 * cannot hover.
 */
function SectionTitle({
  action,
  isOpen,
  onOpen,
  onToggle,
  title,
}: {
  action: { icon: ReactNode; label: string; onPress: () => void };
  isOpen: boolean;
  onOpen?: (() => void) | undefined;
  onToggle: () => void;
  title: string;
}) {
  const { colors } = useTheme();
  const local = useRailStyles();
  const { actionsStyle, focusProps, isHighlighted, pressProps, rowProps } = useRowActions();
  // The row is a view: the title button, the fold mark, and the creation button are siblings, never nested.
  return (
    <View {...rowProps} style={[local.sectionRow, !canHover && local.rowTouch, isHighlighted && local.rowHovered]}>
      {onOpen && <Chevron focusProps={focusProps} isOpen={isOpen} isShown label={title} onPress={onToggle} />}
      <Pressable
        {...pressProps}
        accessibilityLabel={onOpen ? title : `${isOpen ? "Fold" : "Unfold"} ${title}`}
        accessibilityRole="button"
        accessibilityState={onOpen ? {} : { expanded: isOpen }}
        onPress={onOpen ?? onToggle}
        style={local.rowMain}
      >
        {!onOpen && <FoldChevron color={colors.textMuted} isOpen={isOpen} size={16} />}
        <Text style={local.sectionTitle}>{title}</Text>
      </Pressable>
      <View style={actionsStyle}>
        <Pressable
          {...focusProps}
          accessibilityLabel={action.label}
          accessibilityRole="button"
          hitSlop={4}
          onPress={action.onPress}
          style={(state) => [local.newQuest, (state.pressed || isHovered(state)) && local.newQuestHovered]}
        >
          {action.icon}
        </Pressable>
      </View>
    </View>
  );
}

/**
 * The foot of the sidebar, between lines: the global budget's meters, when it has limits, and the plans' limit rings,
 * then the Workshop's row, whose gear stays pressed while the Workshop is shown and which, pressed again, goes back to
 * where the owner was before.
 */
function SidebarFoot({
  client,
  isWorkshopOpen,
  onWorkshop,
}: {
  client: ServiceClient;
  isWorkshopOpen: boolean;
  onWorkshop: () => void;
}) {
  const { colors } = useTheme();
  const local = useRailStyles();
  const { data: global } = useServiceQuery(client, { _tag: "ReadBudget", missionId: null });
  const { data: budgets } = useServiceQuery(client, { _tag: "ReadAccountBudgets" });
  const hasLimits = global !== null && (global.limits.cost !== null || global.limits.tokens !== null);
  const hasPlanUsage =
    budgets?.some((budget) => budget.planLimits !== null && budget.planLimits.windows.length > 0) ?? false;
  return (
    <>
      <Divider />
      {hasLimits && (
        <View style={local.spending}>
          <ReserveRows use={global} />
        </View>
      )}
      {hasPlanUsage && <PlanUsageDots client={client} />}
      {(hasLimits || hasPlanUsage) && <Divider />}
      <Row
        isSelected={isWorkshopOpen}
        label="Workshop"
        leading={<SettingsIcon name="gear" size={18} tint={colors.textSecondary} />}
        onPress={onWorkshop}
      />
    </>
  );
}
