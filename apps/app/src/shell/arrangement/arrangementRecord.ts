import { Option, Schema } from "effect";
import { type Arrangement, isValidArrangement, normalizeArrangement, paneIdsOf } from "./arrangement";

/** The store's record version; a record of a newer version is read as unknown and never overwritten. */
export const arrangementRecordVersion = 1;

/** One quest's remembered Arrangement on this device: its tree, pane recency, folded panes, and when it was changed and opened. */
export type SavedArrangement = {
  readonly arrangement: Arrangement;
  /** Panes the owner folded, kept with the tree so the quest opens as it was left. */
  readonly folded: ReadonlyArray<string>;
  /** When the quest was last opened on this device, which orders Quick open's recent quests. */
  readonly openedAt: number;
  readonly recency: ReadonlyArray<string>;
  /** When the layout last changed. */
  readonly updatedAt: number;
};

const ArrangementNode: Schema.Codec<Arrangement> = Schema.Union([
  Schema.Struct({ _tag: Schema.Literal("Leaf"), paneId: Schema.NonEmptyString }),
  Schema.Struct({
    _tag: Schema.Literal("Split"),
    axis: Schema.Literals(["horizontal", "vertical"]),
    children: Schema.Array(Schema.suspend((): Schema.Codec<Arrangement> => ArrangementNode)).check(
      Schema.isMinLength(1),
    ),
    weights: Schema.Array(Schema.Finite.check(Schema.isGreaterThan(0))),
  }),
]);

// Records saved before CHG-0882 have no folded panes and no opened time: they read as none folded, opened when changed.
const SavedRecord = Schema.Struct({
  arrangement: ArrangementNode,
  folded: Schema.optionalKey(Schema.Array(Schema.String)),
  openedAt: Schema.optionalKey(Schema.Finite),
  recency: Schema.Array(Schema.String),
  updatedAt: Schema.optionalKey(Schema.Finite),
});

const VersionHeader = Schema.Struct({
  version: Schema.Finite,
});

const Envelope = Schema.Struct({
  hosts: Schema.Record(Schema.String, Schema.Unknown),
  version: Schema.Finite,
});

const HostEntries = Schema.Record(Schema.String, Schema.Unknown);
const TreeHolder = Schema.Struct({ arrangement: Schema.Unknown });
const BranchingNode = Schema.Struct({ children: Schema.Array(Schema.Unknown) });

// A tree this version writes is at most four nodes deep; the bound only keeps damaged data from exhausting the stack.
const maxStoredDepth = 16;

const decodeVersionHeader = Schema.decodeUnknownOption(Schema.fromJsonString(VersionHeader));
const decodeEnvelope = Schema.decodeUnknownOption(Schema.fromJsonString(Envelope));
const decodeHostEntries = Schema.decodeUnknownOption(HostEntries);
const decodeTreeHolder = Schema.decodeUnknownOption(TreeHolder);
const decodeBranchingNode = Schema.decodeUnknownOption(BranchingNode);
const decodeSavedRecord = Schema.decodeUnknownOption(SavedRecord);

const isNestedWithin = (node: unknown, levels: number): boolean => {
  if (levels === 0) return false;
  const branching = decodeBranchingNode(node);
  return Option.isNone(branching) || branching.value.children.every((child) => isNestedWithin(child, levels - 1));
};

// Checked before the recursive decoder, which has no bound of its own.
const isBoundedRecord = (raw: unknown): boolean => {
  const holder = decodeTreeHolder(raw);
  return Option.isSome(holder) && isNestedWithin(holder.value.arrangement, maxStoredDepth);
};

/** The decoded store: the saved Arrangements by host and quest, and whether this version may write it. */
export type ArrangementRecords = {
  readonly hosts: Readonly<Record<string, Readonly<Record<string, SavedArrangement>>>>;
  /** False for a record of a newer version, which this version neither reads nor overwrites. */
  readonly isWritable: boolean;
};

/** A saved Arrangement read from storage, or null when it is malformed, past 4x2 or 8 panes, or opens a pane twice. */
export const savedArrangementOf = (raw: unknown): SavedArrangement | null => {
  if (!isBoundedRecord(raw)) return null;
  const decoded = decodeSavedRecord(raw);
  if (Option.isNone(decoded) || !isValidArrangement(decoded.value.arrangement)) return null;
  const arrangement = normalizeArrangement(decoded.value.arrangement);
  const paneIds = new Set(paneIdsOf(arrangement));
  const updatedAt = decoded.value.updatedAt ?? 0;
  const keptFolded = [...new Set((decoded.value.folded ?? []).filter((paneId) => paneIds.has(paneId)))];
  return {
    arrangement,
    folded: keptFolded.length === paneIds.size ? [] : keptFolded,
    openedAt: decoded.value.openedAt ?? updatedAt,
    recency: decoded.value.recency.filter((paneId) => paneIds.has(paneId)),
    updatedAt,
  };
};

/** The store's records from its stored text: empty and writable when absent or unreadable, empty and read-only when newer. */
export const arrangementRecordsOf = (raw: string | null): ArrangementRecords => {
  if (raw === null) return { hosts: {}, isWritable: true };
  // Check the version header first so a newer version with different fields is never mistaken for corrupt and overwritten.
  const header = decodeVersionHeader(raw);
  if (Option.isSome(header) && header.value.version > arrangementRecordVersion) return { hosts: {}, isWritable: false };
  const decoded = decodeEnvelope(raw);
  if (Option.isNone(decoded)) return { hosts: {}, isWritable: true };
  if (decoded.value.version !== arrangementRecordVersion) return { hosts: {}, isWritable: true };
  const hosts: Record<string, Record<string, SavedArrangement>> = {};
  for (const [hostKey, rawHost] of Object.entries(decoded.value.hosts)) {
    // One damaged host entry holds no records, and must not take the other hosts' records with it.
    const rawEntries = decodeHostEntries(rawHost);
    if (Option.isNone(rawEntries)) continue;
    const entries: Record<string, SavedArrangement> = {};
    for (const [questId, rawSaved] of Object.entries(rawEntries.value)) {
      const saved = savedArrangementOf(rawSaved);
      if (saved !== null) entries[questId] = saved;
    }
    hosts[hostKey] = entries;
  }
  return { hosts, isWritable: true };
};

/** The stored text for a set of records at the current version. */
export const arrangementRecordsTextOf = (hosts: ArrangementRecords["hosts"]): string =>
  JSON.stringify({ hosts, version: arrangementRecordVersion });
