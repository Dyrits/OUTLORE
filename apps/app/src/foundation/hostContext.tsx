import type { HostId, KnownHost } from "@outlore/contracts";
import { createContext, useContext } from "react";
import type { ServiceClient } from "./client";

/** The computer whose Outlore the window shows: this one, or a paired host's (device-pairing). */
type ActiveHost = {
  /** The paired host's identifier; null while the window shows this computer's own Outlore. */
  readonly hostId: string | null;
  readonly name: string;
};

export const ActiveHostContext = createContext<ActiveHost>({ hostId: null, name: "This computer" });

/** Which computer's Outlore the window shows, so a screen can leave out what only works on the computer it runs on. */
export const useActiveHost = () => useContext(ActiveHostContext);

/** Whether the window shows a paired host's Outlore and not its own computer's. */
export const useIsRemoteHost = () => useContext(ActiveHostContext).hostId !== null;

/** The link to the host the window shows, for what is asked from deep in the window; null until one is up. */
export const ConnectedClientContext = createContext<ServiceClient | null>(null);

/** What the top bar's host menu and Workshop Hosts card need to list, switch, add, and remove hosts. */
export type HostMenuProps = {
  /** The paired host the window shows; null for this computer. */
  readonly activeId: string | null;
  /** This computer's own name. */
  readonly computerName: string;
  /** Whether the window has a computer of its own to show; a browser has only the hosts it paired with. */
  readonly hasLocalComputer: boolean;
  readonly hosts: readonly KnownHost[];
  /** Whether the currently selected host link is reachable. */
  readonly isActiveReachable?: boolean;
  readonly onAdd: () => void;
  readonly onChoose: (hostId: string | null) => void;
  readonly onRemove?: (hostId: HostId) => Promise<void>;
};

/** The host menu the window offers; null where the window cannot pair. */
export const HostMenuContext = createContext<HostMenuProps | null>(null);

/** The host menu of the window, or null where it cannot pair. */
export const useHostMenu = () => useContext(HostMenuContext);
