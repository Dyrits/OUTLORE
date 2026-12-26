/** One Crest of the owner's set as the gallery searches it; the generated index has this shape. */
export type CrestSearchEntry = {
  readonly family: string;
  readonly name: string;
  readonly number: number;
  readonly shape: string;
  readonly symbol: string;
};

/** What the gallery says when a search matches no Crest. */
export const noCrestMessage = "No Crest by that name.";

/** What the gallery says when the app holds no Crest at all: each Realm then shows its initial. */
export const noCrestSetMessage = "No Crests in this build yet.";

/** What the gallery says in place of its grid, or null while some Crest matches. */
export function crestGalleryNoticeOf(
  entries: ReadonlyArray<CrestSearchEntry>,
  matches: ReadonlyArray<CrestSearchEntry>,
): string | null {
  if (entries.length === 0) return noCrestSetMessage;
  return matches.length === 0 ? noCrestMessage : null;
}

/** The Crests whose name, family or symbol holds every word of the query, ignoring case; an empty query keeps them all. */
export function crestMatchesOf(
  entries: ReadonlyArray<CrestSearchEntry>,
  query: string,
): ReadonlyArray<CrestSearchEntry> {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries;
  return entries.filter((entry) => {
    const fields = [entry.name, entry.family, entry.symbol].map((field) => field.toLowerCase());
    return words.every((word) => fields.some((field) => field.includes(word)));
  });
}

/** The matches with one Crest moved to the front, so a short grid shows it; as they were when it is not among them. */
export function crestsLedBy(matches: ReadonlyArray<CrestSearchEntry>, number: number): ReadonlyArray<CrestSearchEntry> {
  const lead = matches.find((entry) => entry.number === number);
  return lead === undefined ? matches : [lead, ...matches.filter((entry) => entry !== lead)];
}

/** Another Crest among the matches, chosen with `random` (0 up to, not including, 1); null when no other one matches. */
export function shuffledCrestOf(
  matches: ReadonlyArray<CrestSearchEntry>,
  currentNumber: number,
  random: () => number = Math.random,
): number | null {
  const others = matches.filter((entry) => entry.number !== currentNumber);
  const chosen = others[Math.floor(random() * others.length)];
  return chosen === undefined ? null : chosen.number;
}
