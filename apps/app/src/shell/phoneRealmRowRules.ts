import type { CrestPillRealm } from "../crest/crestPill";
import { realmUnreachableNoteOf } from "./realmSidebar";

// What the Outposts tab's Realm row and its sheet say about each Realm.

/** The line under the current Realm's name: its host or why it cannot be reached, and whether another Realm needs the owner. */
export const realmRowNoteOf = ({
  hostName,
  isAsked,
  isUnreachable,
}: {
  readonly hostName: string;
  readonly isAsked: boolean;
  readonly isUnreachable: boolean;
}): string => {
  const host = isUnreachable ? realmUnreachableNoteOf(hostName) : `on ${hostName}`;
  return isAsked ? `${host} · another Realm needs you` : host;
};

/** What a Realm's row in the sheet says under its name: its host, then what sets it apart. */
export const realmStateOf = (
  entry: Pick<CrestPillRealm, "hasAttention" | "hostName" | "isReachable" | "key">,
  activeKey: string,
): ReadonlyArray<string> => [
  ...(entry.hostName === undefined ? [] : [entry.hostName]),
  ...(entry.key === activeKey ? ["Shown now"] : []),
  ...(entry.hasAttention === true ? ["Needs you"] : []),
  ...(entry.isReachable ? [] : ["Unreachable"]),
];
