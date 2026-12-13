// The life of the window's links: opening one and closing it when it is no longer wanted, following the hosts the local
// service knows, and following why a link is down. The clients are handed in, so their order is tested without a socket.

import type { KnownHost } from "@outlore/contracts";
import type { HostLink } from "./hostStatus";

interface Closable {
  readonly close: () => void;
}

// The function answered gives the link up: one already open is closed and withdrawn, and one that opens afterwards is
// closed unseen, so a slow connection never replaces a newer choice.
/** Opens a link and publishes it while it is wanted. */
export function holdLink<Link extends Closable>(
  connect: () => Promise<Link>,
  publish: (link: Link | null) => void,
  fail: (message: string) => void,
): () => void {
  let isWanted = true;
  let held: Link | null = null;
  connect().then(
    (link) => {
      if (!isWanted) return link.close();
      held = link;
      publish(link);
    },
    (reason: unknown) => {
      if (isWanted) fail(reason instanceof Error ? reason.message : String(reason));
    },
  );
  return () => {
    isWanted = false;
    const open = held;
    held = null;
    open?.close();
    publish(null);
  };
}

/** What the local service tells of this computer and the hosts it is paired with. */
export interface HostDirectory {
  readonly readHosts: () => Promise<readonly KnownHost[]>;
  readonly readName: () => Promise<string>;
  readonly subscribeHosts: (listener: () => void) => () => unknown;
  readonly subscribeName: (listener: () => void) => () => unknown;
}

/** Reads the paired hosts and this computer's name, and reads each again when it changes; a failed read changes nothing. */
export function followHostDirectory(
  directory: HostDirectory,
  publish: { readonly hosts: (hosts: readonly KnownHost[]) => void; readonly name: (name: string) => void },
): () => void {
  let isWanted = true;
  let hostsGeneration = 0;
  let nameGeneration = 0;
  const loadHosts = () => {
    const generation = ++hostsGeneration;
    void directory.readHosts().then(
      (hosts) => {
        if (isWanted && generation === hostsGeneration) publish.hosts(hosts);
      },
      () => {},
    );
  };
  const loadName = () => {
    const generation = ++nameGeneration;
    void directory.readName().then(
      (name) => {
        if (isWanted && generation === nameGeneration) publish.name(name);
      },
      () => {},
    );
  };
  loadHosts();
  loadName();
  const stopHosts = directory.subscribeHosts(loadHosts);
  const stopName = directory.subscribeName(loadName);
  return () => {
    isWanted = false;
    stopHosts();
    stopName();
  };
}

/** Publishes why a link is down, now and whenever that changes. */
export function followLinkState(
  client: HostLink & { readonly subscribeFailure: (listener: () => void) => () => unknown },
  publish: (link: HostLink) => void,
): () => void {
  const read = () =>
    publish({
      failure: client.failure,
      hasConnected: client.hasConnected,
      hasGivenUp: client.hasGivenUp,
      hasReleaseMismatch: client.hasReleaseMismatch,
      isPairingNeeded: client.isPairingNeeded,
    });
  read();
  const unsubscribe = client.subscribeFailure(read);
  return () => void unsubscribe();
}
