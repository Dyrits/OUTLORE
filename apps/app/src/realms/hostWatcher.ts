import { ClientFrameJson, type RealmWatchCard, RealmWatchView, ServerFrameJson } from "@outlore/contracts";
import { Option, Schema } from "effect";
import { hostLinkCodes } from "../foundation/hosts";
import type { OpenTransport, Transport } from "../foundation/transport";
import {
  answeredWatchLink,
  hiddenCloseMillis,
  initialWatchLink,
  type WatchLink,
  watchLinkAfterClose,
  watchRetryDelayOf,
} from "./hostWatch";

// Runs one watch link per watched host (realm-workspaces, Batch 5, ADR 0034) over the transports it is given: it asks
// each host WatchRealms and nothing else, reports the cards and reachability it learns, and paces the tries.

const decodeFrame = Schema.decodeUnknownOption(ServerFrameJson);
/** The identifier of the one request a watch link sends. */
const watchRequestId = "watch";
const watchRequest = Schema.encodeSync(ClientFrameJson)({ id: watchRequestId, request: { _tag: "WatchRealms" } });

/** What a watch link learned of its host: its Realms with their counts when it answered, or why it is not reached. */
export type HostWatchReport =
  | { readonly hostKey: string; readonly realms: ReadonlyArray<RealmWatchCard>; readonly isReachable: true }
  | { readonly hostKey: string; readonly failure: string; readonly isReachable: false };

/** The watch links of the window: which hosts, whether the window is hidden, and a nudge when the network returns. */
export interface HostWatcher {
  /** Closes every link for good. */
  readonly dispose: () => void;
  /** Notes the window hidden or shown: links close after it has been hidden 10 minutes and open again when it shows. */
  readonly setHidden: (isHidden: boolean) => void;
  /** Watches exactly these hosts by their Realm-card host keys, opening and closing links to match. */
  readonly setHosts: (hostKeys: ReadonlyArray<string>) => void;
  /** Tries a waiting link again at once, as when the network returns, and probes the open ones. */
  readonly wake: () => void;
}

/** One host's link: its pace, the transport open now, and the try that waits for its time. */
type Entry = { link: WatchLink; transport: Transport | null; timer: ReturnType<typeof setTimeout> | null };

/** Starts watching through `openTransport`, telling `onReport` what each link learns. */
export function createHostWatcher(options: {
  readonly onReport: (report: HostWatchReport) => void;
  readonly openTransport: (hostKey: string) => OpenTransport;
}): HostWatcher {
  const entries = new Map<string, Entry>();
  let isHidden = false;
  let isDisposed = false;
  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = (entry: Entry) => {
    if (entry.timer !== null) clearTimeout(entry.timer);
    entry.timer = null;
  };

  /** Ends the entry's transport without hearing of it again: what closes it decides what follows. */
  const dropTransport = (entry: Entry) => {
    const transport = entry.transport;
    entry.transport = null;
    transport?.close();
  };

  const fail = (hostKey: string, entry: Entry, code: number, reason: string) => {
    dropTransport(entry);
    entry.link = watchLinkAfterClose(entry.link, code, reason);
    options.onReport({ failure: entry.link.failure ?? reason, hostKey, isReachable: false });
    if (entry.link.phase !== "waiting") return;
    entry.timer = setTimeout(() => {
      entry.timer = null;
      open(hostKey, entry);
    }, watchRetryDelayOf(entry.link.failures));
  };

  const receive = (hostKey: string, entry: Entry, data: unknown) => {
    const frame = Option.getOrNull(decodeFrame(data));
    if (frame === null) return;
    if (frame._tag === "Failure" && frame.id === watchRequestId) {
      // The host's own words are the reason; a refusal ends the link as a refused pairing does, anything else is tried again.
      const code = frame.error.kind === "AccessRefused" ? hostLinkCodes.refused : hostLinkCodes.couldNotOpen;
      fail(hostKey, entry, code, frame.error.message);
      return;
    }
    const isAnswer = frame._tag === "Success" && frame.id === watchRequestId;
    if (!isAnswer && frame._tag !== "RealmWatch") return;
    const realms = frame._tag === "RealmWatch" ? frame.realms : realmsOf(frame.value);
    if (realms === null) return;
    entry.link = answeredWatchLink;
    options.onReport({ hostKey, isReachable: true, realms });
  };

  function open(hostKey: string, entry: Entry) {
    if (isDisposed || entries.get(hostKey) !== entry) return;
    clearTimer(entry);
    entry.link = { ...entry.link, phase: "opening" };
    let transport: Transport | null = null;
    const isCurrent = () => transport !== null && entry.transport === transport;
    transport = options.openTransport(hostKey)({
      onClose: (code, reason) => {
        if (isCurrent()) fail(hostKey, entry, code, reason);
      },
      onError: () => {},
      onOpen: () => {
        if (isCurrent()) transport?.send(watchRequest);
      },
      onText: (data) => {
        if (isCurrent()) receive(hostKey, entry, data);
      },
    });
    entry.transport = transport;
  }

  const pause = (entry: Entry) => {
    clearTimer(entry);
    dropTransport(entry);
    if (entry.link.phase !== "ended") entry.link = { ...entry.link, phase: "paused" };
  };

  const add = (hostKey: string) => {
    const entry: Entry = { link: initialWatchLink, timer: null, transport: null };
    entries.set(hostKey, entry);
    if (hideTimer !== null || !isHidden) open(hostKey, entry);
    else entry.link = { ...entry.link, phase: "paused" };
  };

  return {
    dispose: () => {
      isDisposed = true;
      if (hideTimer !== null) clearTimeout(hideTimer);
      for (const entry of entries.values()) pause(entry);
      entries.clear();
    },
    setHidden: (next) => {
      if (isDisposed || next === isHidden) return;
      isHidden = next;
      if (hideTimer !== null) clearTimeout(hideTimer);
      hideTimer = null;
      if (next) {
        hideTimer = setTimeout(() => {
          hideTimer = null;
          for (const entry of entries.values()) pause(entry);
        }, hiddenCloseMillis);
        return;
      }
      for (const [hostKey, entry] of entries) if (entry.link.phase === "paused") open(hostKey, entry);
    },
    setHosts: (hostKeys) => {
      if (isDisposed) return;
      const wanted = new Set(hostKeys);
      for (const [hostKey, entry] of entries) {
        if (wanted.has(hostKey)) continue;
        pause(entry);
        entries.delete(hostKey);
      }
      for (const hostKey of wanted) if (!entries.has(hostKey)) add(hostKey);
    },
    wake: () => {
      if (isDisposed) return;
      for (const [hostKey, entry] of entries) {
        // A paused link waits for the window to show; an ended one for a new pairing.
        if (entry.link.phase === "waiting") open(hostKey, entry);
        else entry.transport?.probe?.();
      }
    },
  };
}

const decodeView = Schema.decodeUnknownOption(RealmWatchView);

/** The Realms in a WatchRealms answer, or null when it is not one. */
const realmsOf = (value: unknown): ReadonlyArray<RealmWatchCard> | null =>
  Option.getOrNull(Option.map(decodeView(value), (view) => view.realms));
