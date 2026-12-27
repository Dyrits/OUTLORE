import { type MissionSummary, type Request, RitualId, WorkspaceId } from "@outlore/contracts";
import { act } from "react";
import { flush } from "./fakeRealmHost";
import { connectHeldHost } from "./heldHost";
import { missionSummaryOf } from "./missionSummary";
import type { PageElement, StandInPage } from "./standInPage";

/** The Outpost the lists under test belong to. */
export const listedOutpostId = WorkspaceId.make("outpost-a");

/** A quest of that Outpost. */
export const listedQuestOf = (id: string, overrides: Partial<MissionSummary> = {}) =>
  missionSummaryOf(id, "outpost-a", overrides);

/** A daily Ritual of that Outpost that has not run. */
export const listedRitualOf = (id: string, overrides: Partial<MissionSummary> = {}) =>
  listedQuestOf(id, {
    ritual: {
      id: RitualId.make(`ritual-${id}`),
      isOn: true,
      lastRunAt: null,
      lastRunState: null,
      nextRunAt: null,
      originMissionId: null,
      schedule: { _tag: "Daily", time: "07:00" },
    },
    ...overrides,
  });

/** The whole Ritual the host answers with, which the switch writes back. */
export const wholeRitualOf = (id: string, isOutpostArchived = false) => ({
  fallbacks: [],
  id: `ritual-${id}`,
  instruction: "Look.",
  isOn: true,
  isOutpostArchived,
  lastRunAt: null,
  lastRunState: null,
  missionId: id,
  nextRunAt: null,
  originMissionId: null,
  primary: { accountId: null, effort: "default", harness: "claude", model: "default" },
  schedule: { _tag: "Daily", time: "07:00" },
  scope: [],
  threadId: `top-${id}`,
  title: `Quest ${id}`,
});

/** A host that answers both lists' reads and holds every write, which it answers with `results` when confirmed. */
export const connectListHost = (
  missions: ReadonlyArray<MissionSummary>,
  rituals: ReadonlyArray<unknown> = [],
  results: Partial<Record<Request["_tag"], unknown>> = {},
) => connectHeldHost({ reads: { ListMissions: { missions, workspaces: [] }, ListRituals: rituals }, results });

/** Lets the reads and writes a list has just sent be answered. */
export const settle = () =>
  act(async () => {
    await flush();
  });

/** What the rows' buttons starting with `prefix` are called, in the order they stand. */
export const rowsOf = (page: StandInPage, prefix: string) =>
  page
    .select((element) => element.getAttribute("aria-label")?.startsWith(prefix) === true)
    .map((element) => element.getAttribute("aria-label"));

type MenuAction = { readonly label: string; readonly onPress: () => void };
type Fiber = { readonly memoizedProps: unknown; readonly return: Fiber | null };

/** Chooses from a row's menu, which the page stand-in cannot open: runs the action the menu around its button holds. */
export const choose = (button: PageElement, label: string) => {
  const key = Object.keys(button).find((name) => name.startsWith("__reactFiber"));
  let fiber = key === undefined ? null : (button as unknown as Record<string, Fiber | null>)[key];
  while (fiber !== null && fiber !== undefined) {
    const { actions } = (fiber.memoizedProps ?? {}) as { readonly actions?: ReadonlyArray<MenuAction> };
    if (actions !== undefined) {
      const action = actions.find((each) => each.label === label);
      if (action === undefined) throw new Error(`The menu offers no ${label}.`);
      // An action may hand back its request's promise, which would make this an act nobody awaits.
      act(() => {
        action.onPress();
      });
      return;
    }
    fiber = fiber.return;
  }
  throw new Error("No menu holds that button.");
};
