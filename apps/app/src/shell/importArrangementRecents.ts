import { Option, Predicate, Schema } from "effect";
import { type DeviceStorage, deviceStorage, readDeviceItem, writeDeviceItem } from "../foundation/deviceStorage";
import { recordRecentQuest } from "./outpostViews";

// What becomes of the split panes' saved layouts (realm-workspaces, task 13): the layouts are deleted at the first
// start, and only the quests each host had opened lately carry over, into the recently opened quests of the Outpost
// views that Quick open lists.

/** Storage key of the split panes' saved layouts: one JSON value holding every host's quests. */
export const arrangementStorageKey = "outlore:arrangements-1";

/**
 * Storage key of the pane widths the chain of panes kept before CHG-0892 saved a layout per quest, which nothing has
 * read or written since.
 */
export const paneWeightsStorageKey = "outlore:pane-weights-2";

/** The quests one host's saved layouts name, in the order they are handed over. */
type ArrangementRecents = { readonly hostKey: string; readonly quests: ReadonlyArray<string> };

const decodeTime = Schema.decodeUnknownOption(Schema.Finite);

// A quest's own opened time comes first; a record saved before the layouts kept it says only when it last changed,
// and one that says neither stands with the oldest.
const openedTimeOf = (record: { readonly [key: PropertyKey]: unknown }): number => {
  const openedAt = decodeTime(record.openedAt);
  if (Option.isSome(openedAt)) return openedAt.value;
  const updatedAt = decodeTime(record.updatedAt);
  return Option.isSome(updatedAt) ? updatedAt.value : 0;
};

/**
 * Each host's quests in the order they are handed over, so that the recents list them as the split panes did: the
 * latest first, and in their stored order between quests opened at the same time. Nothing where none is stored or the
 * stored text is damaged.
 */
export const arrangementRecentsOf = (text: string | null): ReadonlyArray<ArrangementRecents> => {
  if (text === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Predicate.isObject(parsed) || !Predicate.isObject(parsed.hosts)) return [];
  const hosts: Array<ArrangementRecents> = [];
  for (const [hostKey, quests] of Object.entries(parsed.hosts)) {
    // A host's damaged entry holds no quests, and must not take the other hosts' with it.
    if (!Predicate.isObject(quests)) continue;
    const opened: Array<{ index: number; openedAt: number; questId: string }> = [];
    // A quest's layout itself is not read: any record names a quest its host opened, and only its times place it.
    for (const [index, [questId, record]] of Object.entries(quests).entries()) {
      if (Predicate.isObject(record)) opened.push({ index, openedAt: openedTimeOf(record), questId });
    }
    // Each quest is put at the front of the recents in turn, so they go oldest first; of two opened at the same time
    // the one stored last goes first and so ends behind the other, as the split panes listed them.
    opened.sort((current, next) => current.openedAt - next.openedAt || next.index - current.index);
    if (opened.length > 0) hosts.push({ hostKey, quests: opened.map(({ questId }) => questId) });
  }
  return hosts;
};

// Reads and writes let a refusal through, so a failed read or quota-exceeded write retains the legacy record for retry.
const importStorage: DeviceStorage = { ...deviceStorage, getItem: readDeviceItem, setItem: writeDeviceItem };

/**
 * Carries each host's quests from the split panes' saved layouts into its recently opened quests, oldest first, then
 * removes the saved layouts and the pane widths once every write succeeds. Called once at app start.
 */
export const importArrangementRecents = (storage: DeviceStorage = importStorage): void => {
  let text: string | null;
  try {
    text = storage.getItem(arrangementStorageKey);
  } catch {
    // Nothing is taken from a store that cannot be read: the next start asks again.
    return;
  }
  for (const { hostKey, quests } of arrangementRecentsOf(text)) {
    for (const questId of quests) {
      if (!recordRecentQuest(hostKey, questId, storage)) return;
    }
  }
  storage.removeItem(arrangementStorageKey);
  storage.removeItem(paneWeightsStorageKey);
};
