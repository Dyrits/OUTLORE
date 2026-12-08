import { useEffect, useMemo, useRef } from "react";
import { isMobileApp } from "../foundation/browser/page";
import { subscribeConnectivityWake, subscribeWindowHidden } from "../foundation/native/connectivityWake";
import { deferredTransport, type OpenTransport } from "../foundation/transport";
import { watchedHostsOf } from "./hostWatch";
import { createHostWatcher, type HostWatcher } from "./hostWatcher";
import { hostIdFromKey } from "./realmCards";
import type { RealmStore } from "./realmStoreTypes";

/** What the window knows of its hosts that the watch links need (realm-workspaces, Batch 5). */
export type HostWatchSource = {
  readonly computerName: string;
  readonly hosts: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  /** Whether this is a plain browser, which has no computer of its own to watch. */
  readonly isBrowser: boolean;
  /** Opens a watch link to a paired host, or to this computer's service when given null. */
  readonly openWatchTransport: (hostId: string | null) => OpenTransport;
};

/** A link that cannot open, for a host asked of a window that has no way to watch. */
const unavailable = (): OpenTransport => deferredTransport(Promise.reject(new Error("Nothing to watch with.")));

/**
 * Keeps one watch link to each paired host but the selected one (and to this computer while a remote host is selected)
 * and tells `store` what they learn; the phone app holds none. The selected host's own link is left alone.
 */
export function useHostWatch(store: RealmStore, source: HostWatchSource | null, selectedHostId: string | null) {
  const watched = useMemo(
    () =>
      source === null
        ? []
        : watchedHostsOf({
            computerName: source.computerName,
            hasLocalService: !source.isBrowser,
            hosts: source.hosts,
            isMobileApp,
            selectedHostId,
          }),
    [selectedHostId, source],
  );
  // Read when a link reports or opens, so that the watcher outlives a renamed host or a new way to open links.
  const namesRef = useRef(new Map<string, string>());
  namesRef.current = new Map(watched.map((host) => [host.hostKey, host.hostName]));
  const openRef = useRef(source?.openWatchTransport ?? null);
  openRef.current = source?.openWatchTransport ?? null;
  const watcherRef = useRef<HostWatcher | null>(null);
  // A window given nothing to watch with, as the phone app's, holds no watcher and listens to nothing.
  const canWatch = source !== null && !isMobileApp;

  useEffect(() => {
    if (!canWatch) return;
    const watcher = createHostWatcher({
      onReport: (report) =>
        store.applyWatch(
          report.isReachable ? { ...report, hostName: namesRef.current.get(report.hostKey) ?? report.hostKey } : report,
        ),
      openTransport: (hostKey) => (openRef.current ?? unavailable)(hostIdFromKey(hostKey)),
    });
    watcherRef.current = watcher;
    const stopHidden = subscribeWindowHidden(watcher.setHidden);
    // Showing the window or the network returning tries a waiting link at once.
    const stopWake = subscribeConnectivityWake(watcher.wake);
    return () => {
      stopHidden();
      stopWake();
      watcher.dispose();
      watcherRef.current = null;
    };
  }, [canWatch, store]);

  const hostKeys = watched.map((host) => host.hostKey).join("\n");
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new watcher (new store, or watching begins) must be told the hosts.
  useEffect(() => {
    watcherRef.current?.setHosts(hostKeys === "" ? [] : hostKeys.split("\n"));
  }, [canWatch, hostKeys, store]);
}
