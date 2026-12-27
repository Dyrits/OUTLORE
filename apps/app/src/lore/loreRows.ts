import type { LoreEntry } from "@outlore/contracts";
import { agoOf, timeOf } from "../foundation/formatting";
import { loreFadingLabelOf, loreOriginLabelOf, scopeNameOf } from "../foundation/loreLabels";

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

/** The lines an opened lore row shows apart from its text: who saved it and when, how it fades and is used, what it rests on. */
export const loreDetailLinesOf = (
  entry: Pick<
    LoreEntry,
    "isPinned" | "kind" | "origin" | "savedAt" | "savedByTitle" | "state" | "strength" | "tokens" | "updatedAt" | "uses"
  >,
): ReadonlyArray<string> => {
  const origin = loreOriginLabelOf(entry.origin);
  return [
    [
      `Saved by ${entry.savedByTitle === null ? "you" : `"${entry.savedByTitle}"`}`,
      timeOf(entry.savedAt),
      ...(entry.updatedAt === entry.savedAt ? [] : [`changed ${timeOf(entry.updatedAt)}`]),
      `${entry.tokens} tokens`,
    ].join(" · "),
    loreFadingLabelOf(entry),
    ...(origin === null ? [] : [origin]),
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
