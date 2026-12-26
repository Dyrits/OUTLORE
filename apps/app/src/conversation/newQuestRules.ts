import {
  type MissionDetail,
  type MissionId,
  type MissionSummary,
  type Settings,
  type Tier,
  TierName,
  tierLabelOf,
  type WorkspaceId,
} from "@outlore/contracts";
import { presetOf } from "../editors/presets";
import { tierNames } from "../settings/tierNames";
import { latestFirstOf } from "../shell/questRecency";

/**
 * Whether a thread is a quest the owner has not written in yet, which its pane opens with the new quest's screen: the
 * quest's own thread, with nothing said in it and no terminal open, in a quest that is no Ritual's and takes turns.
 */
export const isUnstartedQuestOf = ({
  canTakeTurns,
  entries,
  isRitual,
  isTerminalOpen,
  messageCount,
  parentId,
}: {
  readonly canTakeTurns: boolean;
  /** What the feed would draw, which holds a first message before the host lists it. */
  readonly entries: ReadonlyArray<{ readonly _tag: string }>;
  readonly isRitual: boolean;
  /** A terminal is drawn by the conversation alone, so opening one brings the conversation back. */
  readonly isTerminalOpen: boolean;
  readonly messageCount: number;
  readonly parentId: MissionDetail["thread"]["parentId"];
}): boolean =>
  parentId === null &&
  canTakeTurns &&
  !isRitual &&
  !isTerminalOpen &&
  messageCount === 0 &&
  // A budget's line is not the owner writing: a host with a default budget writes one in every new quest.
  entries.every((entry) => entry._tag === "BudgetEvent");

/** The stack a quest runs on, or null while its backups are unread. */
export const currentStackOf = (
  thread: Pick<Tier, "accountId" | "effort" | "harness" | "model">,
  backups: Tier["backups"] | null,
): Tier | null =>
  backups === null
    ? null
    : {
        accountId: thread.accountId,
        backups,
        effort: thread.effort,
        harness: thread.harness,
        model: thread.model,
      };

/** One of the three tiers as the new quest's screen offers it. */
export type TierCard = {
  readonly hint: string;
  /** Whether the quest runs on this tier's whole stack now. */
  readonly isChosen: boolean;
  /** Which of the three tiers it is, whatever the owner calls it. */
  readonly key: TierName;
  readonly name: string;
  readonly tier: Tier;
};

/**
 * The tiers the owner has set, in their order; `current` is the quest's stack, or null while its backups are unread.
 * Tiers holding the same stack cannot be told apart, so only the first is chosen.
 */
export const tierCardsOf = (
  settings: Pick<Settings, "companionPresets" | "tiers">,
  current: Tier | null,
): ReadonlyArray<TierCard> => {
  const presets = TierName.literals.flatMap((key) => {
    const tier = settings.tiers[key];
    if (tier === null) return [];
    const { backups, ...runner } = tier;
    return [{ backups, key, name: key, runner, tier }];
  });
  const chosen = presetOf(presets, current);
  return presets.map((preset) => ({
    hint: tierNames.find(({ name }) => name === preset.key)?.hint ?? "",
    isChosen: preset === chosen,
    key: preset.key,
    name: tierLabelOf(settings.companionPresets?.tierNames, preset.key),
    tier: preset.tier,
  }));
};

/** How many quests the screen lists, so the message box stays in view. */
const recentLimit = 4;

/** The other quests of the new quest's Outpost (or of the Borderlands) that hold something, latest first. */
export const recentQuestsOf = (
  missions: ReadonlyArray<MissionSummary>,
  missionId: MissionId,
  outpostId: WorkspaceId | null,
): ReadonlyArray<MissionSummary> =>
  latestFirstOf(
    missions.filter(
      (mission) =>
        mission.id !== missionId && mission.workspaceId === outpostId && !mission.isEmpty && mission.ritual === null,
    ),
  ).slice(0, recentLimit);

/** What the message box asks for before a quest's first message; short, so it keeps to one line in a narrow column. */
export const newQuestPlaceholder = "Describe the goal";
