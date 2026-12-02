import { RealmId } from "@outlore/contracts";
import { Option, Schema } from "effect";
import { type CardStorage, deviceCardStorage } from "./realmCards";

// The Realm last active on each host, remembered on this device so a host opens where the owner left it (ADR 0030).

/** Storage key for the last active Realm identifier remembered per host. */
export const activeRealmsStorageKey = "outlore:active-realms-1";

const decodeRealmId = Schema.decodeUnknownOption(RealmId);

/** Reads the map of last active Realm identifiers remembered per host from storage. */
export function readActiveRealmsByHost(storage: CardStorage = deviceCardStorage): Readonly<Record<string, RealmId>> {
  const raw = storage.getItem(activeRealmsStorageKey);
  if (raw === null) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const result: Record<string, RealmId> = {};
  for (const [hostKey, value] of Object.entries(parsed)) {
    const decoded = decodeRealmId(value);
    if (Option.isSome(decoded)) result[hostKey] = decoded.value;
  }
  return result;
}

/** Saves the Realm last active on one host; `current`, a running store's own map, stands for what storage holds. */
export function saveActiveRealmForHost(
  hostId: string,
  realmId: RealmId,
  storage: CardStorage = deviceCardStorage,
  current: Readonly<Record<string, RealmId>> | null = null,
): Readonly<Record<string, RealmId>> {
  const next = { ...(current ?? readActiveRealmsByHost(storage)), [hostId]: realmId };
  storage.setItem(activeRealmsStorageKey, JSON.stringify(next));
  return next;
}

/** Forgets the Realm remembered for every host outside `knownHostKeys`; nothing is written when none goes. */
export function forgetActiveRealmsOutside(
  knownHostKeys: ReadonlySet<string>,
  storage: CardStorage = deviceCardStorage,
  current: Readonly<Record<string, RealmId>> | null = null,
): Readonly<Record<string, RealmId>> {
  const entries = Object.entries(current ?? readActiveRealmsByHost(storage));
  const kept = entries.filter(([hostKey]) => knownHostKeys.has(hostKey));
  const next = Object.fromEntries(kept);
  if (kept.length !== entries.length) storage.setItem(activeRealmsStorageKey, JSON.stringify(next));
  return next;
}
