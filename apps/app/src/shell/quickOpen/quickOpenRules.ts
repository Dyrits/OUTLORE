import { type QuickOpenActionDefinition, quickOpenActions, reopenPaneAction } from "./quickOpenActions";
import {
  type QuickOpenEntry,
  type QuickOpenErrandItem,
  type QuickOpenGroup,
  type QuickOpenOtherHostRealm,
  type QuickOpenOutpostItem,
  type QuickOpenQuestItem,
  type QuickOpenSection,
  quickOpenSectionLabels,
} from "./quickOpenEntries";

export type { QuickOpenActionDefinition, QuickOpenActionId } from "./quickOpenActions";
// The entry types stay reachable from here, where the first batches imported them.
export type {
  QuickOpenEntry,
  QuickOpenErrandItem,
  QuickOpenGroup,
  QuickOpenOtherHostRealm,
  QuickOpenOutpostItem,
  QuickOpenQuestItem,
  QuickOpenSection,
} from "./quickOpenEntries";

/** The inputs required to rank Quick open results. */
export type QuickOpenInput = {
  /** Whether the open quest has a closed pane to bring back, which adds that action. */
  readonly canReopenPane?: boolean;
  readonly currentRealmId: string;
  /** The current Realm's errands the host found for the query. */
  readonly errands?: readonly QuickOpenErrandItem[];
  /** Whether the list is the Outposts to start a quest in, after "New quest in an Outpost". */
  readonly isChoosingOutpost?: boolean;
  readonly otherHostRealms: readonly QuickOpenOtherHostRealm[];
  readonly outposts: readonly QuickOpenOutpostItem[];
  readonly query: string;
  readonly quests: readonly QuickOpenQuestItem[];
  readonly recentQuestIds: readonly string[];
};

const matchesQuery = (text: string | null, needle: string): boolean => text?.toLowerCase().includes(needle) ?? false;

// Reopening stands after the two ways of starting a quest, where the agreed list has it.
const actionsOf = (input: QuickOpenInput): readonly QuickOpenActionDefinition[] =>
  input.canReopenPane === true ? quickOpenActions.toSpliced(2, 0, reopenPaneAction) : quickOpenActions;

const questEntryOf = (
  quest: QuickOpenQuestItem,
  section: "recent" | "current" | "otherRealms",
  isCurrentRealm: boolean,
): QuickOpenEntry => ({
  _tag: "Quest",
  id: `quest:${quest.id}`,
  isCurrentRealm,
  questId: quest.id,
  realmId: quest.realmId,
  ...(isCurrentRealm || quest.crest === undefined ? {} : { crest: quest.crest }),
  ...(isCurrentRealm ? {} : { realmName: quest.realmName }),
  section,
  ...(quest.state !== undefined ? { state: quest.state } : {}),
  subtitle: quest.outpostName ?? "Borderlands",
  title: quest.title,
  topThreadId: quest.topThreadId ?? null,
});

const actionEntryOf = (action: QuickOpenActionDefinition): QuickOpenEntry => ({
  _tag: "Action",
  actionId: action.id,
  id: action.id,
  section: "actions",
  subtitle: null,
  title: action.label,
});

const errandEntryOf = (errand: QuickOpenErrandItem): QuickOpenEntry => ({
  _tag: "Errand",
  id: `errand:${errand.threadId}`,
  missionId: errand.missionId,
  section: "current",
  state: errand.state,
  subtitle: `${errand.outpostName ?? "Borderlands"} · ${errand.questTitle}`,
  threadId: errand.threadId,
  title: errand.title,
});

// An empty field lists every Outpost of the Realm, which is what choosing where to start a quest needs.
const outpostEntriesOf = (input: QuickOpenInput, needle: string): QuickOpenEntry[] =>
  input.outposts
    .filter(
      (outpost) =>
        outpost.realmId === input.currentRealmId && (needle.length === 0 || matchesQuery(outpost.name, needle)),
    )
    .map((outpost) => ({
      _tag: "Outpost" as const,
      id: `outpost:${outpost.id}`,
      outpostId: outpost.id,
      realmId: outpost.realmId,
      section: "current" as const,
      subtitle: "Outpost",
      title: outpost.name,
    }));

/** Ranks Quick open entries for the current query across recent quests, current Realm, other Realms, other hosts, and actions. */
export function rankQuickOpen(input: QuickOpenInput): readonly QuickOpenEntry[] {
  const needle = input.query.trim().toLowerCase();
  if (input.isChoosingOutpost === true) return outpostEntriesOf(input, needle);
  if (needle.length === 0) {
    const questById = new Map(input.quests.map((quest) => [quest.id, quest] as const));
    const seenIds = new Set<string>();
    const recentEntries: QuickOpenEntry[] = [];
    for (const recentId of input.recentQuestIds) {
      if (seenIds.has(recentId)) continue;
      seenIds.add(recentId);
      const quest = questById.get(recentId);
      if (quest !== undefined) {
        recentEntries.push(questEntryOf(quest, "recent", quest.realmId === input.currentRealmId));
      }
    }
    return [...recentEntries, ...actionsOf(input).map(actionEntryOf)];
  }

  const currentQuests: QuickOpenEntry[] = [];
  const otherRealmQuests: QuickOpenEntry[] = [];
  for (const quest of input.quests) {
    const isCurrentRealm = quest.realmId === input.currentRealmId;
    if (isCurrentRealm) {
      if (matchesQuery(quest.title, needle) || matchesQuery(quest.outpostName, needle)) {
        currentQuests.push(questEntryOf(quest, "current", true));
      }
    } else if (
      matchesQuery(quest.title, needle) ||
      matchesQuery(quest.outpostName, needle) ||
      matchesQuery(quest.realmName, needle)
    ) {
      otherRealmQuests.push(questEntryOf(quest, "otherRealms", false));
    }
  }

  // The host's errand search already matched the query; the ranker keeps only titles that match, as it does for quests.
  const currentErrands = (input.errands ?? [])
    .filter((errand) => matchesQuery(errand.title, needle))
    .map(errandEntryOf);
  const currentOutposts = outpostEntriesOf(input, needle);

  // Other hosts are matched by Realm name only, because only one host link is open at a time.
  const otherHosts: QuickOpenEntry[] = input.otherHostRealms
    .filter((realm) => matchesQuery(realm.realmName, needle))
    .map((realm) => ({
      _tag: "OtherHostRealm" as const,
      hostId: realm.hostId,
      id: `host-realm:${realm.hostId}:${realm.realmId}`,
      isReachable: realm.isReachable,
      realmId: realm.realmId,
      realmName: realm.realmName,
      section: "otherHosts" as const,
      subtitle: realm.isReachable ? realm.hostName : `${realm.hostName} · Unreachable`,
      title: realm.realmName,
    }));

  const matchingActions = actionsOf(input)
    .filter((action) => matchesQuery(action.label, needle))
    .map(actionEntryOf);

  return [
    ...currentQuests,
    ...currentErrands,
    ...currentOutposts,
    ...otherRealmQuests,
    ...otherHosts,
    ...matchingActions,
  ];
}

/** The row of the action a shortcut names among all that Quick open offers, whatever the field holds, or null when it offers none. */
export function offeredActionOf(input: QuickOpenInput, shortcut: string): QuickOpenEntry | null {
  const offered = rankQuickOpen({ ...input, isChoosingOutpost: false, query: "" });
  return offered.find((entry) => entry._tag === "Action" && entry.actionId === shortcut) ?? null;
}

/** The sentence an empty list shows, which in the Outpost chooser tells a Realm without Outposts from words matching none. */
export function emptyResultsTextOf(
  input: Pick<QuickOpenInput, "currentRealmId" | "isChoosingOutpost" | "outposts">,
): string {
  if (input.isChoosingOutpost !== true) return "No matching quests, errands, Outposts, Realms, or actions.";
  const hasOutposts = input.outposts.some((outpost) => outpost.realmId === input.currentRealmId);
  return hasOutposts ? "No matching Outposts." : "This Realm has no Outposts.";
}

/** Groups a ranked list of Quick open entries into contiguous sections preserving order. */
export function groupQuickOpenEntries(entries: readonly QuickOpenEntry[]): readonly QuickOpenGroup[] {
  const groups: { entries: QuickOpenEntry[]; label: string; section: QuickOpenSection }[] = [];
  for (const entry of entries) {
    const previous = groups[groups.length - 1];
    if (previous !== undefined && previous.section === entry.section) {
      previous.entries.push(entry);
    } else {
      groups.push({ entries: [entry], label: quickOpenSectionLabels[entry.section], section: entry.section });
    }
  }
  return groups;
}
