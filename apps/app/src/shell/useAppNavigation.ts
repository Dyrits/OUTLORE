import type { MissionId, ThreadId } from "@outlore/contracts";
import { type Dispatch, useMemo, useRef } from "react";
import type { useRightPanel } from "../foundation/useRightPanel";
import type { RitualFormTarget } from "../rituals/ritualFormNavigation";
import type { SettingsSectionId } from "../settings/settingsSections";
import type { Location, navigate, QuestOrigin } from "./location";
import { detailsModeOf } from "./navigation";
import type { Place } from "./placeCatalog";
import type { OutpostListing } from "./questTree";
import { windowViewOf } from "./windowView";

/** Builds stable navigation, sidebar, details, and view objects for the main app window. */
export function useAppNavigation(
  location: Location,
  dispatch: Dispatch<Parameters<typeof navigate>[1]>,
  rightPanel: ReturnType<typeof useRightPanel>,
) {
  const { openMission, selectedMission } = location;
  // The navigation reaches the panels, which skip rendering while their props are the same: it keeps one identity for
  // good, reading what changes (the open quest, the details panel) from refs, so one panel's change never renders another.
  const openMissionRef = useRef(openMission);
  openMissionRef.current = openMission;
  const rightPanelRef = useRef(rightPanel);
  rightPanelRef.current = rightPanel;

  const { navigation, sidebar } = useMemo(() => {
    const openMissionFromAnywhere = (id: MissionId, origin?: QuestOrigin) =>
      dispatch(origin === undefined ? { id, type: "quest" } : { id, origin, type: "quest" });
    const openSideQuest = (missionId: MissionId, id: ThreadId, origin?: QuestOrigin) =>
      dispatch(origin === undefined ? { id, missionId, type: "thread" } : { id, missionId, origin, type: "thread" });
    const goTo = (nextPlace: Place) => dispatch({ place: nextPlace, type: "place" });
    // A row that points at the channel asks to reveal it (task 07); the sidebar's Outpost rows leave it as it was left.
    const openChannel = (listing: OutpostListing | null, shouldRevealChannel?: boolean) =>
      dispatch({ listing, shouldRevealChannel, type: "channel" });
    return {
      navigation: {
        backFromQuest: () => dispatch({ type: "backFromQuest" }),
        closeRitualForm: () => dispatch({ target: null, type: "ritualForm" }),
        goTo,
        handlePaneSplit: () => dispatch({ type: "paneSplitHandled" }),
        openChannel,
        openMission: openMissionFromAnywhere,
        openParent: (quest: { workspaceId: string | null; workspaceName: string | null }) =>
          dispatch({ quest, type: "parent" }),
        openThread: openSideQuest,
        openThreadInSplit: (missionId: MissionId, id: ThreadId) =>
          dispatch({ id, missionId, shouldSplitPane: true, type: "thread" }),
        reopenClosedPane: () => dispatch({ type: "reopenPane" }),
        selectMission: (id: MissionId | null) => {
          dispatch({ id, type: "select" });
          rightPanelRef.current.show(id === null ? null : { tab: "quest" });
        },
        selectThread: (id: ThreadId | null) => {
          if (openMissionRef.current !== null) dispatch({ id, missionId: openMissionRef.current, type: "thread" });
        },
        setErrandStarter: (isOpen: boolean) => dispatch({ isOpen, type: "errandStarter" }),
        setPermissions: (isOpen: boolean) => dispatch({ isOpen, type: "permissions" }),
        setSettingsSection: (section: SettingsSectionId) => dispatch({ section, type: "section" }),
        showDetails: (isOpen: boolean) => rightPanelRef.current.show(isOpen ? { tab: "quest" } : null),
      },
      sidebar: {
        onOpenArchive: () => goTo("Archived"),
        onOpenChannel: openChannel,
        onOpenChronicle: () => goTo("Chronicle"),
        onOpenLore: () => goTo("Lore"),
        onOpenMission: openMissionFromAnywhere,
        onOpenThread: openSideQuest,
      },
    };
  }, [dispatch]);

  const archiveNavigation = useMemo(
    () => ({
      outpost: () => dispatch({ place: "Home", type: "place" }),
      quest: (quest: { workspaceId: string | null; workspaceName: string | null }) =>
        dispatch({ quest, type: "parent" }),
    }),
    [dispatch],
  );
  const pageNavigation = useMemo(
    () => ({
      isChroniclerBudgetOpen: location.isChroniclerBudgetOpen,
      onChroniclerBudget: (isOpen: boolean) => dispatch({ isOpen, type: "chroniclerBudget" }),
      onPage: (page: typeof location.page) => dispatch({ page, type: "page" }),
      page: location.page,
    }),
    [dispatch, location.isChroniclerBudgetOpen, location.page],
  );
  const ritualFormNavigation = useMemo(
    () => ({ open: (target: RitualFormTarget) => dispatch({ target, type: "ritualForm" }) }),
    [dispatch],
  );
  const detailsMode = detailsModeOf({ openMission, selectedMission });
  const isDetailsOpen = rightPanel.content?.tab === "quest";
  const details = useMemo(
    () =>
      detailsMode === "toggle"
        ? {
            isOpen: isDetailsOpen,
            onToggle: () =>
              rightPanelRef.current.show(rightPanelRef.current.content?.tab === "quest" ? null : { tab: "quest" }),
          }
        : null,
    [detailsMode, isDetailsOpen],
  );
  const view = useMemo(() => windowViewOf(location), [location]);

  return { archiveNavigation, details, navigation, pageNavigation, ritualFormNavigation, sidebar, view };
}
