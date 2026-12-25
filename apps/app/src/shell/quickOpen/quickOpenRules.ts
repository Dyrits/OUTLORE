import { type QuickOpenActionDefinition, quickOpenActions } from "./quickOpenActions";
import {
  type QuickOpenEntry,
  type QuickOpenErrandItem,
  type QuickOpenGroup,
  type QuickOpenOtherHostRealm,
  type QuickOpenOutpostItem,
  type QuickOpenQuestItem,
  type QuickOpenQuestSection,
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
  readonly currentRealmId: string;
  /** The current Realm's errands the host found for the query. */
  readonly errands?: readonly QuickOpenErrandItem[];
  /** Built-in actions to include; defaults to `quickOpenActions` (narrow/phone). */
  readonly actions?: readonly QuickOpenActionDefinition[];
  /** Whether the list is the Outposts to start a quest in, after "New quest in an Outpost". */
  readonly isChoosingOutpost?: boolean;
  readonly otherHostRealms: readonly QuickOpenOtherHostRealm[];
  readonly outposts: readonly QuickOpenOutpostItem[];
  readonly query: string;
  readonly quests: readonly QuickOpenQuestItem[];
  readonly recentQuestIds: readonly string[];
};

const matchesQuery = (text: string | null, needle: string): boolean => text?.toLowerCase().includes(needle) ?? false;

const questEntryOf = (
  quest: QuickOpenQuestItem,
  section: QuickOpenQuestSection,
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

/** How many of the quests that need the owner the empty field lists, so the actions stay in view. */
const needsLimit = 5;

/** What an empty field offers: the quests that need the owner, then the recent ones not among them, then the actions. */
const startEntriesOf = (input: QuickOpenInput, actions: readonly QuickOpenActionDefinition[]): QuickOpenEntry[] => {
  const needs = input.quests
    .filter(
      (quest) => quest.realmId === input.currentRealmId && (quest.state === "Attention" || quest.state === "Failed"),
    )
    .slice(0, needsLimit);
  const questById = new Map(input.quests.map((quest) => [quest.id, quest] as const));
  const seenIds = new Set(needs.map((quest) => quest.id));
  const recentEntries: QuickOpenEntry[] = [];
  for (const recentId of input.recentQuestIds) {
    if (seenIds.has(recentId)) continue;
    seenIds.add(recentId);
    const quest = questById.get(recentId);
    if (quest !== undefined) {
      recentEntries.push(questEntryOf(quest, "recent", quest.realmId === input.currentRealmId));
    }
  }
  return [...needs.map((quest) => questEntryOf(quest, "needs", true)), ...recentEntries, ...actions.map(actionEntryOf)];
};

/** Ranks Quick open entries for the current query across recent quests, current Realm, other Realms, other hosts, and actions. */
export function rankQuickOpen(input: QuickOpenInput): readonly QuickOpenEntry[] {
  const actions = input.actions ?? quickOpenActions;
  const needle = input.query.trim().toLowerCase();
  if (input.isChoosingOutpost === true) return outpostEntriesOf(input, needle);
  if (needle.length === 0) return startEntriesOf(input, actions);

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

  const matchingActions = actions.filter((action) => matchesQuery(action.label, needle)).map(actionEntryOf);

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

/**
 * Where the highlight goes when the empty field's list changes under it, as a quest starting to need the owner does: it
 * stays on the row it was on. A highlight left on the first row, on no quest, stays at the top, so a list that was still
 * loading does not leave it on an action.
 */
export function keptIndexOf(shown: readonly QuickOpenEntry[], next: readonly QuickOpenEntry[], index: number): number {
  const highlighted = shown[index];
  if (highlighted === undefined || (index === 0 && highlighted._tag !== "Quest")) return index;
  const found = next.findIndex((entry) => entry.id === highlighted.id);
  return found === -1 ? index : found;
}
