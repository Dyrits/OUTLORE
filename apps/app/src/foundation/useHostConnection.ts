import type { HostId, KnownHost } from "@outlore/contracts";
import { createPairedHosts } from "@outlore/controller";
import { openBrowserTransport, pairFromBrowser } from "@outlore/controller/browser";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePhoneUse } from "../phone/usePhoneUse";
import { isMobileApp, isRemoteOnly, pageSettings } from "./browser/page";
import { ServiceClient } from "./client";
import { removeAndReselect } from "./hostRemoval";
import { type HostLink, hostStatusOf } from "./hostStatus";
import { pairingStorage } from "./native/pairingStorage";
import type { PairingOffer } from "./pairingOffer";
import { pairingOfferOf } from "./pairingOffer";
import { useConnectivityWake } from "./useConnectivityWake";
import { usePairingLinks } from "./usePairingLinks";

/**
 * Owns the window's local service and its selected host connection. In a plain browser there is no local service: the
 * browser keeps its own pairings and opens the encrypted link to a host itself (browser access, 0019).
 */
export function useHostConnection() {
  const usesRemoteHost = useMemo(isRemoteOnly, []);
  const deviceNoun: "browser" | "computer" | "phone" = isMobileApp ? "phone" : usesRemoteHost ? "browser" : "computer";
  const pairedHosts = useMemo(() => (usesRemoteHost ? createPairedHosts(pairingStorage()) : null), [usesRemoteHost]);
  // The local service always stays connected: it lists the hosts and pairs with them. The window shows either its own
  // data or, through it, a paired host's (device-pairing).
  const [localClient, setLocalClient] = useState<ServiceClient | null>(null);
  const [hostId, setHostIdState] = useState<string | null>(
    () => pairedHosts?.activeId() ?? pairedHosts?.known()[0]?.id ?? null,
  );
  const [hostClient, setHostClient] = useState<ServiceClient | null>(null);
  const [hosts, setHosts] = useState<readonly KnownHost[]>(() => pairedHosts?.known() ?? []);
  const [hasLoadedHosts, setHasLoadedHosts] = useState(usesRemoteHost);
  const [computerName, setComputerName] = useState(`This ${deviceNoun}`);
  // Read when an asynchronous step finishes, as the owner may have chosen another host since it began.
  const selectedHostRef = useRef(hostId);
  const setHostId = useCallback(
    (next: string | null) => {
      selectedHostRef.current = next;
      pairedHosts?.setActive(next);
      setHostIdState(next);
    },
    [pairedHosts],
  );
  const readHostId = useCallback(() => selectedHostRef.current, []);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setFailure(null);
    setAttempt((current) => current + 1);
  }, []);
  const [isAddingHost, setIsAddingHostState] = useState(false);
  // A pairing link that opened the app waits here, with its code, until the owner pairs or cancels (device-pairing).
  const [offer, setOffer] = useState<PairingOffer | null>(null);
  const setIsAddingHost = useCallback((isAdding: boolean) => {
    setIsAddingHostState(isAdding);
    if (!isAdding) setOffer(null);
  }, []);
  const [link, setLink] = useState<HostLink | null>(null);
  const client = hostId === null ? localClient : hostClient;
  const [failure, setFailure] = useState<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt explicitly restarts a failed connection.
  useEffect(() => {
    if (usesRemoteHost) return;
    let isCurrent = true;
    let opened: ServiceClient | null = null;
    ServiceClient.connect().then(
      (connected) => {
        if (!isCurrent) return connected.close();
        opened = connected;
        setLocalClient(connected);
      },
      (error: Error) => {
        if (isCurrent) setFailure(error.message);
      },
    );
    return () => {
      isCurrent = false;
      opened?.close();
      setLocalClient(null);
    };
  }, [usesRemoteHost, attempt]);
  // The hosts this installation is paired with, and its own computer's name, read from the local service.
  useEffect(() => {
    if (localClient === null) return;
    const loadHosts = () =>
      void localClient.request({ _tag: "ListHosts" }).then(
        (next) => {
          setHosts(next);
          setHasLoadedHosts(true);
        },
        () => {},
      );
    const loadName = () => void localClient.request({ _tag: "ReadHostName" }).then(setComputerName, () => {});
    loadHosts();
    loadName();
    const unsubscribeHosts = localClient.subscribe(loadHosts, "ListHosts");
    const unsubscribeName = localClient.subscribe(loadName, "ReadHostName");
    return () => {
      unsubscribeHosts();
      unsubscribeName();
    };
  }, [localClient]);
  // The link to the chosen host opens when it is chosen and closes when another is.
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt explicitly restarts a failed connection.
  useEffect(() => {
    if (hostId === null) return;
    let isCurrent = true;
    let opened: ServiceClient | null = null;
    const connecting =
      pairedHosts === null
        ? ServiceClient.connect(hostId)
        : ServiceClient.connectThrough(openBrowserTransport(pairedHosts, hostId, pageSettings()), hostId);
    connecting.then(
      (connected) => {
        if (!isCurrent) return connected.close();
        opened = connected;
        setHostClient(connected);
      },
      (error: Error) => {
        if (isCurrent) setFailure(error.message);
      },
    );
    return () => {
      isCurrent = false;
      opened?.close();
      setHostClient(null);
    };
  }, [hostId, pairedHosts, attempt]);
  // The phone app serves the host's phone_* calls over this link; no other screen does (phone-control).
  usePhoneUse(isMobileApp ? hostClient : null, hostId === null ? null : (pairedHosts?.link(hostId)?.deviceId ?? null));
  // Foregrounding the app or regaining connectivity wakes the active client so backoff ends and dead sockets are probed.
  const wakeActive = useCallback(() => client?.wake(), [client]);
  useConnectivityWake(client === null ? null : wakeActive);
  // The link that updates the selected host when it runs another release than this device: a second link that keeps it.
  const openUpdateLink = useCallback(
    () =>
      hostId === null
        ? Promise.reject(new Error("No host is selected."))
        : pairedHosts === null
          ? ServiceClient.connect(hostId, "update")
          : ServiceClient.connectThrough(
              openBrowserTransport(pairedHosts, hostId, pageSettings(), { shouldAcceptOtherRelease: true }),
              hostId,
            ),
    [hostId, pairedHosts],
  );
  // The one way a pairing link reaches Add a host, from the address bar, the desktop's protocol handler, or a phone's.
  const hasHostsRef = useRef(hosts.length > 0);
  hasHostsRef.current = hosts.length > 0;
  const offerPairing = useCallback(
    (link: string) => {
      const next = pairingOfferOf(link, {
        hasHosts: hasHostsRef.current,
        isBrowser: usesRemoteHost,
        // The mobile app has no address bar and asks before pairing.
        isPhone: isMobileApp,
      });
      if (next === null) return;
      setOffer(next);
      setIsAddingHostState(true);
    },
    [usesRemoteHost],
  );
  // Listens to pairing links from the phone URL, browser hash fragment, or desktop protocol handler.
  usePairingLinks(offerPairing, usesRemoteHost);
  // A browser pairs on its own and keeps the host; a desktop window asks its local service to.
  const pair = useCallback(
    async (code: string, deviceName: string): Promise<KnownHost> => {
      if (pairedHosts !== null) {
        const host = await pairFromBrowser(code, deviceName, pairedHosts, pageSettings());
        setHosts(pairedHosts.known());
        return host;
      }
      if (localClient === null) throw new Error("Connecting to the local service…");
      return localClient.request({ _tag: "AddHost", code, deviceName });
    },
    [localClient, pairedHosts],
  );
  const removeHost = useCallback(
    (targetHostId: HostId): Promise<boolean> =>
      removeAndReselect<readonly KnownHost[]>({
        // A browser moves to another host it paired with; a window with its own computer goes back to it.
        fallbackOf: (remaining) => (pairedHosts === null ? null : (remaining[0]?.id ?? null)),
        publish: setHosts,
        readSelected: () => selectedHostRef.current,
        remove: () => {
          if (pairedHosts !== null) {
            pairedHosts.remove(targetHostId);
            return pairedHosts.known();
          }
          if (localClient === null) return Promise.reject(new Error("Connecting to the local service…"));
          return localClient.request({ _tag: "RemoveHost", hostId: targetHostId });
        },
        removedId: targetHostId,
        select: setHostId,
      }),
    [localClient, pairedHosts, setHostId],
  );
  // Why the link to a host is down, when it is, for the banner over the window.
  useEffect(() => {
    if (client === null) {
      setLink(null);
      return;
    }
    const update = () =>
      setLink({
        failure: client.failure,
        hasConnected: client.hasConnected,
        hasGivenUp: client.hasGivenUp,
        hasReleaseMismatch: client.hasReleaseMismatch,
        isPairingNeeded: client.isPairingNeeded,
      });
    update();
    const unsubscribe = client.subscribeFailure(update);
    return () => void unsubscribe();
  }, [client]);
  const activeHost = useMemo(
    () => ({
      hostId,
      name: hostId === null ? computerName : (hosts.find((host) => host.id === hostId)?.name ?? "Host"),
    }),
    [computerName, hostId, hosts],
  );
  const status = hostStatusOf({
    failure,
    hasHosts: hosts.length > 0,
    hostId,
    isBrowser: usesRemoteHost,
    link,
    name: activeHost.name,
  });
  return {
    activeHost,
    client,
    computerName,
    deviceNoun,
    hasLoadedHosts,
    hostId,
    hosts,
    isAddingHost,
    isBrowser: usesRemoteHost,
    offer,
    offerPairing,
    openUpdateLink,
    pair,
    readHostId,
    removeHost,
    retry,
    setFailure,
    setHostId,
    setIsAddingHost,
    status,
  };
}
