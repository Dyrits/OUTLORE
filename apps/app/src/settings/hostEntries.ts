import { localHostKey } from "../realms/realmCards";

// The rows of the Workshop's hosts card: this computer, when it runs a service, then every paired host.

type HostMenuPart = {
  readonly computerName: string;
  readonly hasLocalComputer: boolean;
  readonly hosts: ReadonlyArray<{ readonly id: string; readonly name: string }>;
};

/** One row of the hosts card. */
export type HostEntry = {
  readonly address: null;
  readonly id: string;
  readonly isLocal?: boolean;
  readonly isReachable?: boolean;
  readonly name: string;
};

/**
 * The hosts card's rows. A paired host has no reachability here, so its row reads "Paired host": a saved pairing does not
 * show that the host can be reached now.
 */
export const hostEntriesOf = (menu: HostMenuPart): ReadonlyArray<HostEntry> => [
  ...(menu.hasLocalComputer
    ? [{ address: null, id: localHostKey, isLocal: true, isReachable: true, name: menu.computerName }]
    : []),
  ...menu.hosts.map((host) => ({ address: null, id: host.id, name: host.name })),
];
