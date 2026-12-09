import type { PairedHosts } from "@outlore/controller";
import { openBrowserTransport } from "@outlore/controller/browser";
import { pageSettings } from "./browser/page";
import { ServiceClient } from "./client";
import { hostEndpointOf, ownWatchEndpointOf } from "./hosts";
import { deferredTransport, type OpenTransport, socketTransport } from "./transport";

/**
 * How the app opens a watch link (realm-workspaces, Batch 5) to a paired host, or to this computer's service when
 * `hostId` is null: a browser opens its own, on the relay alone; the desktop window goes through its service, at
 * `/host/<id>/watch` for a paired host and at `/watch` for this computer.
 */
export const watchTransportOf =
  (pairedHosts: PairedHosts | null) =>
  (hostId: string | null): OpenTransport => {
    if (pairedHosts !== null && hostId !== null) {
      return openBrowserTransport(pairedHosts, hostId, pageSettings(), { isWatching: true });
    }
    const bridge = window.outlore;
    if (bridge === undefined) return deferredTransport(Promise.reject(new Error("No desktop bridge.")));
    return deferredTransport(
      bridge
        .endpoint()
        .then((endpoint) =>
          socketTransport(hostId === null ? ownWatchEndpointOf(endpoint) : hostEndpointOf(endpoint, hostId, "watch")),
        ),
    );
  };

/**
 * Opens the link that updates the selected host when it runs another release than this device: a second link that
 * keeps such a host, where the window's own would end (app-updates).
 */
export const openUpdateLinkOf = (pairedHosts: PairedHosts | null, hostId: string | null): Promise<ServiceClient> => {
  if (hostId === null) return Promise.reject(new Error("No host is selected."));
  if (pairedHosts === null) return ServiceClient.connect(hostId, "update");
  const transport = openBrowserTransport(pairedHosts, hostId, pageSettings(), { shouldAcceptOtherRelease: true });
  return ServiceClient.connectThrough(transport, hostId);
};
