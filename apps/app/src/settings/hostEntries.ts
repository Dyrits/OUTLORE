import { localHostKey } from "../realms";

// The rows of the Workshop's hosts card: this computer, when it runs a service, then every paired host.

type HostMenuPart = {
  readonly activeId?: string | null;
  readonly computerName: string;
  readonly hasLocalComputer: boolean;
  readonly hosts: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  readonly isActiveReachable?: boolean;
};

/** One row of the hosts card. */
export type HostEntry = {
  readonly id: string;
  readonly isLocal?: boolean;
  readonly isReachable?: boolean;
  readonly name: string;
};

/**
 * The hosts card's rows: reachability is reported only for this computer or the currently active paired host, while
 * other paired hosts read "Paired host" instead of claiming reachability without a live link.
 */
export const hostEntriesOf = (menu: HostMenuPart): ReadonlyArray<HostEntry> => [
  ...(menu.hasLocalComputer ? [{ id: localHostKey, isLocal: true, isReachable: true, name: menu.computerName }] : []),
  ...menu.hosts.map((host) => ({
    id: host.id,
    ...(menu.activeId === host.id && menu.isActiveReachable !== undefined
      ? { isReachable: menu.isActiveReachable }
      : {}),
    name: host.name,
  })),
];
