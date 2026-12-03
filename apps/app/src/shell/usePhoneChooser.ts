import { type RealmId, WorkspaceId } from "@outlore/contracts";
import type { Dispatch } from "react";
import { useEffect, useMemo, useState } from "react";
import type { ServiceClient } from "../foundation/client";
import { allMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import type { Location, NavigationEvent } from "./location";
import { errandChoicesOf, outpostChoicesOf, questChoicesOf } from "./phoneChoices";
import {
  type Choice,
  type ChoiceKind,
  type ChoosingTab,
  chosenEventOf,
  type PhoneSelection,
  type PhoneTab,
  tappedTabOf,
} from "./phoneSelection";
import { placementsOf } from "./questTree";
import { useStartQuest } from "./useStartQuest";

/** What the bar's chooser needs of the phone around it. */
export type PhoneChooserInput = {
  readonly client: ServiceClient;
  readonly dispatch: Dispatch<NavigationEvent>;
  /** The location, whose screens and covering layers close the chooser as they come on show. */
  readonly location: Location;
  /** Opens the naming of a new Outpost, which the chooser's first row offers while Outposts is held. */
  readonly onNameOutpost: () => void;
  /** The Realm the chooser's quests and Outposts belong to. */
  readonly realmId: RealmId;
  /** What the bar holds: the outpost, quest and errand chosen. */
  readonly selection: PhoneSelection;
  /** The tab the bar lights, which a tap on another tab changes. */
  readonly shellTab: PhoneTab | null;
};

/**
 * The bar's chooser (CHG-0773): the sheet a held tab opens, which lists the Realm's Outposts and quests and the open
 * quest's errands, with the choices its rows offer and the quest or Outpost its first row makes.
 */
export function usePhoneChooser({
  client,
  dispatch,
  location,
  onNameOutpost,
  realmId,
  selection,
  shellTab,
}: PhoneChooserInput) {
  const [chooser, setChooser] = useState<ChoiceKind | null>(null);
  // The sheet closes whenever another screen or the side menu comes on show.
  const { isMenuOpen, listedOutpost, openMission, openThread, place } = location;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the screen or side menu on show is what closes the sheet.
  useEffect(() => setChooser(null), [isMenuOpen, listedOutpost, openMission, openThread, place]);
  const { data: everything } = useServiceQuery(
    client,
    chooser === "outpost" || chooser === "quest" ? allMissions : null,
  );
  const detailMissionId = chooser === "errand" && selection.quest !== null ? selection.quest : openMission;
  const { data: questDetail } = useServiceQuery(
    client,
    detailMissionId !== null ? { _tag: "ReadMission", missionId: detailMissionId, threadId: null } : null,
  );
  const choices = useMemo(() => {
    if (chooser === "errand") return errandChoicesOf(questDetail?.threads ?? [], selection);
    if (everything === null) return [];
    const placements = placementsOf(everything.missions, everything.workspaces, realmId);
    return chooser === "outpost" ? outpostChoicesOf(placements, selection) : questChoicesOf(placements, selection);
  }, [chooser, everything, questDetail, realmId, selection]);
  const tapTab = (tab: ChoosingTab) => {
    const result = tappedTabOf(tab, selection, shellTab);
    if (result.kind === "dismiss") setChooser(null);
    else if (result.kind === "navigate") {
      setChooser(null);
      dispatch(result.event);
    } else setChooser(result.choice);
  };
  const choose = (choice: Choice) => {
    setChooser(null);
    const event = chosenEventOf(choice, selection);
    if (event !== null) dispatch(event);
  };
  const quest = useStartQuest(
    client,
    selection.outpost?.id == null ? null : WorkspaceId.make(selection.outpost.id),
    (missionId) => dispatch({ id: null, missionId, type: "thread" }),
  );
  // The sheet's first row makes an outpost, a quest in the chosen outpost, or an errand of the chosen quest.
  const create = () => {
    if (chooser === "outpost") {
      setChooser(null);
      onNameOutpost();
    } else if (chooser === "quest") void quest.start();
    else if (selection.quest !== null) {
      setChooser(null);
      dispatch({ id: null, missionId: selection.quest, type: "thread" });
      dispatch({ isOpen: true, type: "errandStarter" });
    }
  };
  return {
    choices,
    choose,
    chooser,
    create,
    /** The quest detail the chooser reads, shared with the panes and the Realm the bar follows. */
    questDetail,
    /** Why a quest the chooser was asked to start was refused, while the quest chooser is open. */
    questFailure: chooser === "quest" ? quest.failure : null,
    setChooser,
    tapTab,
  };
}
