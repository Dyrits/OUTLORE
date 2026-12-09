import { isFinalLinkClose, linkFailureOf } from "../foundation/hosts";
import { localHostKey } from "./realmCards";

// Which hosts the app watches and how each watch link is paced (realm-workspaces, Batch 5, ADR 0034): the pure state
// that `hostWatcher.ts` runs over real links.

/** How soon a watch link is tried again after its first failure in a row. */
const firstRetryMillis = 1_000;
/** The longest wait between two tries of a watch link: the shared relay's allowance is spent on every try (ADR 0016). */
export const longestWatchRetryMillis = 600_000;
/** How long the window stays hidden before its watch links close; they open again when it shows. */
export const hiddenCloseMillis = 600_000;

/** One host the app watches, under its Realm-card host key, with the name its cards carry. */
export type WatchedHost = { readonly hostKey: string; readonly hostName: string };

/**
 * Where a watch link stands: opening, answered by its host, waiting to try again, ended for good (the host refused
 * this installation or runs another release), or paused while the window has long been hidden.
 */
export type WatchPhase = "opening" | "open" | "waiting" | "ended" | "paused";

/** A watch link's pace: its phase, the failures in a row, and why the host is not reached, in the owner's words. */
export type WatchLink = { readonly failure: string | null; readonly failures: number; readonly phase: WatchPhase };

/** A link being opened for the first time. */
export const initialWatchLink: WatchLink = { failure: null, failures: 0, phase: "opening" };

/**
 * The hosts the desktop and web apps watch: every paired host but the selected one, and this computer's own service
 * while a remote host is selected. The phone app watches none.
 */
export const watchedHostsOf = (input: {
  readonly computerName: string;
  readonly hasLocalService: boolean;
  readonly hosts: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  readonly isMobileApp: boolean;
  readonly selectedHostId: string | null;
}): ReadonlyArray<WatchedHost> => {
  if (input.isMobileApp) return [];
  const others = input.hosts
    .filter((host) => host.id !== input.selectedHostId)
    .map((host) => ({ hostKey: host.id, hostName: host.name }));
  const isLocalWatched = input.hasLocalService && input.selectedHostId !== null;
  return isLocalWatched ? [...others, { hostKey: localHostKey, hostName: input.computerName }] : others;
};

/** How long to wait before trying a watch link again after `failures` failures in a row: doubling from 1 s to 10 minutes. */
export const watchRetryDelayOf = (failures: number): number =>
  Math.min(firstRetryMillis * 2 ** Math.max(0, failures - 1), longestWatchRetryMillis);

/** A link its host answered: reachable, its failures forgotten. */
export const answeredWatchLink: WatchLink = { failure: null, failures: 0, phase: "open" };

/**
 * The link once it closed with `code`: waiting to try again, or ended when trying again cannot help (a refused pairing
 * or another release), with why in either case.
 */
export const watchLinkAfterClose = (link: WatchLink, code: number, reason: string): WatchLink => ({
  failure: linkFailureOf(code, reason) ?? "The host could not be reached.",
  failures: link.failures + 1,
  phase: isFinalLinkClose(code) ? "ended" : "waiting",
});
