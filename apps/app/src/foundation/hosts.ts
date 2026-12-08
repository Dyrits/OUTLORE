// Choosing which host the window shows (device-pairing). The pure parts: where a host's link is, how soon to try a
// failed link again, and what a link's close tells the owner.

import { hostLinkCodes } from "@outlore/controller";

/**
 * What a link to a paired host is for: the window's full link, the link that updates a host of another release (which
 * the full link would end), or a watch link that asks the host only how much its Realms need the owner (realm-workspaces,
 * Batch 5).
 */
export type HostLinkKind = "full" | "update" | "watch";

/** The last part of each kind of link's loopback path. */
const hostPathSuffixes = { full: "", update: "/update", watch: "/watch" } satisfies Record<HostLinkKind, string>;

/** The loopback server's address for the link to one paired host; the token and the port stay those of the window's. */
export const hostEndpointOf = (endpoint: string, hostId: string, kind: HostLinkKind = "full") => {
  const url = new URL(endpoint);
  url.pathname = `/host/${hostId}${hostPathSuffixes[kind]}`;
  return url.toString();
};

/**
 * The loopback server's address for the window's watch link to this computer's own service: the service registers it as
 * a watch session from the start (realm-workspaces, Batch 5, ADR 0034).
 */
export const ownWatchEndpointOf = (endpoint: string) => {
  const url = new URL(endpoint);
  url.pathname = "/watch";
  return url.toString();
};

export { hostLinkCodes };

/** The words for a link to a host that closed with `code`, or null when the close says nothing about the host. */
export const linkFailureOf = (code: number, reason: string): string | null =>
  code === hostLinkCodes.couldNotOpen ||
  code === hostLinkCodes.ended ||
  code === hostLinkCodes.refused ||
  code === hostLinkCodes.otherRelease
    ? reason
    : null;

/** Whether a close means no later try can work, so the link stops trying. */
export const isFinalLinkClose = (code: number) => code === hostLinkCodes.refused || code === hostLinkCodes.otherRelease;

/** Whether a close means the host refused this installation, so pairing again is what helps. */
export const isRefusedLinkClose = (code: number) => code === hostLinkCodes.refused;

const shortestRetryMillis = 1_000;
const longestHostRetryMillis = 30_000;

/**
 * How long to wait before trying a link again after `failures` failures in a row: a second for the local service, which
 * is on this computer; for a host it doubles up to half a minute, since each try asks the relay, which has a daily
 * allowance shared by everyone.
 */
export const retryDelayOf = (failures: number, isHost: boolean) =>
  isHost ? Math.min(shortestRetryMillis * 2 ** Math.max(0, failures - 1), longestHostRetryMillis) : shortestRetryMillis;
