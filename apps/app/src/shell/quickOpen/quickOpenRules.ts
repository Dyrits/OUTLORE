import type { MissionState, ThreadState } from "@outlore/contracts";

/** The six built-in actions offered by Quick open. */
export type QuickOpenActionId =
  | "new-quest"
  | "new-outpost-quest"
  | "reopen-pane"
  | "open-chronicle"
  | "open-archive"
  | "open-workshop";

/** One built-in action with its label and keyboard shortcut hint. */
export type QuickOpenActionDefinition = {
  readonly id: QuickOpenActionId;
  readonly label: string;
  readonly shortcut: string;
};

/** The six agreed Quick open actions in display order. */
export const quickOpenActions: readonly QuickOpenActionDefinition[] = [
  { id: "new-quest", label: "New quest", shortcut: "⌘N" },
  { id: "new-outpost-quest", label: "New quest in an Outpost", shortcut: "⇧⌘N" },
  { id: "reopen-pane", label: "Reopen the last closed pane", shortcut: "⇧⌘T" },
  { id: "open-chronicle", label: "Open the Chronicle", shortcut: "⌘1" },
  { id: "open-archive", label: "Open the Archive", shortcut: "⇧⌘A" },
  { id: "open-workshop", label: "Open the Workshop", shortcut: "⌘," },
];

/** The section buckets Quick open groups ranked entries into. */
export type QuickOpenSection = "recent" | "current" | "otherRealms" | "otherHosts" | "actions";

/** Display titles for each Quick open section. */
export const quickOpenSectionLabels = {
  actions: "Actions",
  current: "This Realm",
  otherHosts: "Other hosts",
  otherRealms: "Other Realms",
  recent: "Recent",
} as const satisfies Record<QuickOpenSection, string>;

/** A quest candidate passed into the Quick open ranker. */
export type QuickOpenQuestItem = {
  readonly id: string;
  readonly outpostName: string | null;
  readonly realmId: string;
  readonly realmName: string;
  readonly state?: MissionState | ThreadState;
  readonly title: string;
};

/** An Outpost candidate in the current Realm passed into the Quick open ranker. */
export type QuickOpenOutpostItem = {
  readonly id: string;
  readonly name: string;
  readonly realmId: string;
};

/** A cached Realm card from another host searched by name only. */
export type QuickOpenOtherHostRealm = {
  readonly hostId: string;
  readonly hostName: string;
  readonly isReachable: boolean;
  readonly realmId: string;
  readonly realmName: string;
};

/** The inputs required to rank Quick open results. */
export type QuickOpenInput = {
  readonly currentRealmId: string;
  readonly otherHostRealms: readonly QuickOpenOtherHostRealm[];
  readonly outposts: readonly QuickOpenOutpostItem[];
  readonly query: string;
  readonly quests: readonly QuickOpenQuestItem[];
  readonly recentQuestIds: readonly string[];
};

/** A ranked entry rendered in the Quick open list. */
export type QuickOpenEntry =
  | {
      readonly _tag: "Quest";
      readonly id: string;
      readonly isCurrentRealm: boolean;
      readonly questId: string;
      readonly realmId: string;
      readonly realmName?: string;
      readonly section: "recent" | "current" | "otherRealms";
      readonly state?: MissionState | ThreadState;
      readonly subtitle: string;
      readonly title: string;
    }
  | {
      readonly _tag: "Outpost";
      readonly id: string;
      readonly outpostId: string;
      readonly realmId: string;
      readonly realmName?: string;
      readonly section: "current";
      readonly state?: MissionState | ThreadState;
      readonly subtitle: string;
      readonly title: string;
    }
  | {
      readonly _tag: "OtherHostRealm";
      readonly hostId: string;
      readonly id: string;
      readonly isReachable: boolean;
      readonly realmId: string;
      readonly realmName?: string;
      readonly section: "otherHosts";
      readonly state?: MissionState | ThreadState;
      readonly subtitle: string;
      readonly title: string;
    }
  | {
      readonly _tag: "Action";
      readonly actionId: QuickOpenActionId;
      readonly id: QuickOpenActionId;
      readonly realmName?: string;
      readonly section: "actions";
      readonly shortcut: string;
      readonly state?: MissionState | ThreadState;
      readonly subtitle: string;
      readonly title: string;
    };

/** One contiguous section group of ranked Quick open entries. */
export type QuickOpenGroup = {
  readonly entries: readonly QuickOpenEntry[];
  readonly label: string;
  readonly section: QuickOpenSection;
};

const matchesQuery = (text: string | null, needle: string): boolean => text?.toLowerCase().includes(needle) ?? false;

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
  ...(isCurrentRealm ? {} : { realmName: quest.realmName }),
  section,
  ...(quest.state !== undefined ? { state: quest.state } : {}),
  subtitle: quest.outpostName ?? "Borderlands",
  title: quest.title,
});

const actionEntryOf = (action: QuickOpenActionDefinition): QuickOpenEntry => ({
  _tag: "Action",
  actionId: action.id,
  id: action.id,
  section: "actions",
  shortcut: action.shortcut,
  subtitle: action.shortcut,
  title: action.label,
});

/** Ranks Quick open entries for the current query across recent quests, current Realm, other Realms, other hosts, and actions. */
export function rankQuickOpen(input: QuickOpenInput): readonly QuickOpenEntry[] {
  const needle = input.query.trim().toLowerCase();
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
    return [...recentEntries, ...quickOpenActions.map(actionEntryOf)];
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

  const currentOutposts: QuickOpenEntry[] = input.outposts
    .filter((outpost) => outpost.realmId === input.currentRealmId && matchesQuery(outpost.name, needle))
    .map((outpost) => ({
      _tag: "Outpost" as const,
      id: `outpost:${outpost.id}`,
      outpostId: outpost.id,
      realmId: outpost.realmId,
      section: "current" as const,
      subtitle: "Outpost",
      title: outpost.name,
    }));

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

  const matchingActions = quickOpenActions.filter((action) => matchesQuery(action.label, needle)).map(actionEntryOf);

  return [...currentQuests, ...currentOutposts, ...otherRealmQuests, ...otherHosts, ...matchingActions];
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

/** Wraps the highlighted Quick open row index when stepping up or down with arrow keys. */
export function nextQuickOpenIndex(currentIndex: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return (((currentIndex + delta) % count) + count) % count;
}

/** What a key in Quick open does: the search field reports keys itself, as react-native-web stops them there. */
export type QuickOpenKeyAction = "close" | "next" | "previous" | "open" | "openInSplit";

/** The action of a key pressed in Quick open, or null for a key it leaves to the field (a composing key included). */
export function quickOpenKeyActionOf(
  key: { readonly ctrlKey: boolean; readonly isComposing: boolean; readonly key: string; readonly metaKey: boolean },
  canOpenInSplit: boolean,
): QuickOpenKeyAction | null {
  if (key.isComposing) return null;
  if (key.key === "Escape") return "close";
  if (key.key === "ArrowDown") return "next";
  if (key.key === "ArrowUp") return "previous";
  if (key.key !== "Enter") return null;
  return (key.metaKey || key.ctrlKey) && canOpenInSplit ? "openInSplit" : "open";
}

/** Where Tab moves the focus to stay inside the window, from the focused control's index, or null to let it move. */
export function trappedFocusIndex(focusedIndex: number, count: number, isBackward: boolean): number | null {
  if (count === 0) return null;
  if (focusedIndex < 0) return isBackward ? count - 1 : 0;
  if (!isBackward && focusedIndex === count - 1) return 0;
  if (isBackward && focusedIndex === 0) return count - 1;
  return null;
}
