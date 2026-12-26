import type { ConnectorChoiceCard, JournalView, LoreGauge, MissionDetail } from "@outlore/contracts";
import { choiceViewOf } from "../connectors";
import { percentOf } from "../foundation/countLabels";
import { tokenCountOf } from "../foundation/labels";

/** How many entries a quest's journal holds, as its row says it; nothing while it is being read. */
export const journalValueOf = (journal: Pick<JournalView, "entries"> | null) => {
  if (journal === null) return undefined;
  const count = journal.entries.length;
  if (count === 0) return "No entries";
  return count === 1 ? "1 entry" : `${count} entries`;
};

/** The lore in scope as its row says it: how many entries, and the share of the context window they take. */
export const loreValueOf = ({ count, tokens, windowTokens }: Pick<LoreGauge, "count" | "tokens" | "windowTokens">) => {
  if (count === 0) return "No entries";
  return `${count === 1 ? "1 entry" : `${count} entries`}, ${percentOf(tokens, windowTokens)}%`;
};

/** The thread's folder as its row says it: the path, that it is gone, or that the quest has a scratch folder. */
export const folderValueOf = (workspace: MissionDetail["thread"]["workspace"]) => {
  if (workspace === null) return "The quest's own scratch folder";
  if (workspace.isMissing === true) return `Missing: ${workspace.path ?? workspace.name}`;
  return workspace.path ?? "The quest's own scratch folder";
};

/** The briefing card's words: the briefing, that there is none yet, or why it cannot be shown. A later read that
 * fails keeps what was last read and says why under it. */
export const briefingTextOf = (journal: Pick<JournalView, "briefing"> | null, error: string | null) => {
  if (journal === null)
    return { isError: error !== null, isQuiet: true, refreshError: null, text: error ?? "Reading…" };
  const briefing = journal.briefing.trim();
  return briefing === ""
    ? { isError: false, isQuiet: true, refreshError: error, text: "No briefing yet." }
    : { isError: false, isQuiet: false, refreshError: error, text: briefing };
};

/** The connectors switched on for a quest, by name, as its row says it; nothing while they are being read. */
export const connectorsValueOf = (
  cards: ReadonlyArray<
    Pick<ConnectorChoiceCard, "choice" | "inherited" | "inheritedFrom" | "isEnabled" | "name" | "state">
  > | null,
) => {
  if (cards === null) return undefined;
  if (cards.length === 0) return "None installed";
  const on = cards.filter((card) => choiceViewOf(card).isOn);
  // One still to connect is named first, so that a long list cannot hide it.
  const names = [...on]
    .sort((a, b) => Number(b.state === "NeedsConnecting") - Number(a.state === "NeedsConnecting"))
    .map((card) => (card.state === "NeedsConnecting" ? `${card.name} (needs connecting)` : card.name));
  if (names.length === 0) return "None on";
  return names.length <= 2 ? names.join(", ") : `${names[0]} and ${names.length - 1} more`;
};

/** What a quest's budget shows as a row value: what is spent against the limit, or that there is none. */
export const budgetValueOf = ({ limits, spent }: MissionDetail["mission"]["budget"]) => {
  if (limits.tokens !== null) return `${tokenCountOf(spent.tokens)} of ${tokenCountOf(limits.tokens)} tokens`;
  if (limits.cost !== null) return `$${spent.cost.toFixed(2)} of $${limits.cost.toFixed(2)}`;
  return "No limit";
};
