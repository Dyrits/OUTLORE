import type { LoreEntry } from "@outlore/contracts";
import { agoOf, timeOf } from "../foundation/formatting";
import { loreOriginLabelOf, loreUsesLabelOf, scopeNameOf } from "../foundation/loreLabels";

/** What a lore row says of how an entry stands: its state unless it is Active, and whether it is pinned. */
const standingOf = (entry: Pick<LoreEntry, "isPinned" | "state">) => [
  ...(entry.state === "Active" ? [] : [entry.state.toLowerCase()]),
  ...(entry.isPinned ? ["pinned"] : []),
];

/** All a lore row says of its entry in one line: its scope, kind, state, whether pinned, and how long ago it was saved. */
export const loreMetaLineOf = (
  entry: Pick<LoreEntry, "isPinned" | "kind" | "savedAt" | "scopeLabel" | "state">,
  now: number,
): string => [scopeNameOf(entry.scopeLabel), entry.kind, ...standingOf(entry), agoOf(entry.savedAt, now)].join(" · ");

/** The line under a row's text where its kind and age stand apart: its scope, state and whether pinned. */
export const loreScopeLineOf = (entry: Pick<LoreEntry, "isPinned" | "scopeLabel" | "state">): string =>
  [scopeNameOf(entry.scopeLabel), ...standingOf(entry)].join(" · ");

/** One labelled detail of an opened lore entry. */
export type LoreField = { readonly label: string; readonly value: string };

/** What an opened lore entry says apart from its text: who saved it and when, how it stands and is used, what it rests on. */
export const loreDetailFieldsOf = (
  entry: Pick<
    LoreEntry,
    "isPinned" | "origin" | "savedAt" | "savedByTitle" | "state" | "strength" | "tokens" | "updatedAt" | "uses"
  >,
): ReadonlyArray<LoreField> => {
  const origin = loreOriginLabelOf(entry.origin);
  return [
    { label: "Saved by", value: entry.savedByTitle === null ? "You" : `"${entry.savedByTitle}"` },
    { label: "Saved", value: timeOf(entry.savedAt) },
    ...(entry.updatedAt === entry.savedAt ? [] : [{ label: "Changed", value: timeOf(entry.updatedAt) }]),
    { label: "State", value: entry.isPinned ? `${entry.state}, pinned` : entry.state },
    { label: "Strength", value: `${Math.round(entry.strength * 100)}%` },
    { label: "Use", value: loreUsesLabelOf(entry.uses) },
    { label: "Size", value: `${entry.tokens} tokens` },
    ...(origin === null ? [] : [{ label: "Source", value: origin }]),
  ];
};

/** Whether the search words appear in an entry's text, scope, kind or the title of the quest that saved it; a blank search matches all. */
export const loreMatchesSearch = (
  entry: Pick<LoreEntry, "kind" | "scopeLabel" | "text"> & { readonly savedByTitle?: string | null },
  search: string,
): boolean => {
  const needle = search.trim().toLowerCase();
  if (needle === "") return true;
  return [entry.text, scopeNameOf(entry.scopeLabel), entry.kind, entry.savedByTitle ?? ""].some((field) =>
    field.toLowerCase().includes(needle),
  );
};

/** The entries the list draws: the service's order, kept to those the search matches. */
export const loreRowsFor = <Entry extends Parameters<typeof loreMatchesSearch>[0]>(
  entries: ReadonlyArray<Entry>,
  search: string,
): ReadonlyArray<Entry> => entries.filter((entry) => loreMatchesSearch(entry, search));
